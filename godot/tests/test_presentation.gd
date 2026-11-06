extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var script = load("res://battle/presentation.gd")
	if script == null: return ["Ordered presentation driver is missing"]
	var driver = script.new()
	tree.root.add_child(driver)
	driver.set_process(false)
	var seen: Array = []
	var done := [0]
	driver.event_started.connect(func(event: Dictionary): seen.append(event))
	driver.sequence_finished.connect(func(): done[0] += 1)
	var events: Array[Dictionary] = [
		{"id": 1, "kind": "domain", "payload": {}, "visible_state": {"luck": 69}, "duration_ms": 2500},
		{"id": 2, "kind": "status", "payload": {}, "visible_state": {"luck": 49}, "duration_ms": 0},
	]
	driver.play_events(events, false)
	driver.advance(0.6)
	if absf(driver.event_elapsed_ms - 600) > 0.001: failures.append("Active-time playback must reach 600ms")
	driver.set_hidden(true)
	driver.advance(10)
	if absf(driver.event_elapsed_ms - 600) > 0.001 or seen.size() != 1: failures.append("Hidden time must not advance or reveal queued results")
	driver.set_hidden(false)
	driver.advance(1.9)
	if done[0] != 1 or seen.size() != 2 or seen.back().visible_state.luck != 49: failures.append("Resume must reveal the next result exactly once")
	driver.advance(10)
	if done[0] != 1: failures.append("Finished sequences cannot finish twice")
	driver.play_events(events, false)
	var count: int = seen.size()
	driver.cancel()
	driver.advance(20)
	if seen.size() != count or done[0] != 1: failures.append("Cancelled sequences cannot emit stale effects")
	driver.play_events(events, true)
	driver.advance(2.5)
	if driver.playing or done[0] != 2: failures.append("Reduced playback must complete the same event list")
	driver.queue_free()
	await tree.process_frame
	if not FileAccess.file_exists("res://assets/battle/manifest.json"):
		failures.append("Approved animation atlas manifest is missing")
	else:
		var manifest = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
		if not manifest.fighters.has("cesarini"): failures.append("Cesarini needs his own character atlas")
		for identity in manifest.fighters:
			var fighter: Dictionary = manifest.fighters[identity]
			var texture = load(fighter.texture)
			if texture == null:
				failures.append("Fighter texture must decode")
				continue
			for name in (["idle", "attack", "skill", "hit", "defeat"] + (["transformation"] if identity == "michele_base" else []) if identity in ["matteo","mario","michele_base","michele_ss3"] else ["idle", "attack", "skill", "domain", "hit", "defeat"]):
				var animation: Dictionary = fighter.animations.get(name, {})
				var expected := 24
				if animation.get("frames", []).size() != expected:
					failures.append("Action frame count must match the approved set: " + identity + "/" + name)
				for frame in animation.get("frames", []):
					var region := Rect2(frame.region[0], frame.region[1], frame.region[2], frame.region[3])
					if not Rect2(Vector2.ZERO, texture.get_size()).encloses(region):
						failures.append("Fighter frame must remain inside its texture")
		var matteo: Dictionary = manifest.fighters.matteo
		if matteo.base_height != 128 or matteo.animations.has("domain"):
			failures.append("Matteo must use the shared body scale without gaining an enemy domain")
		var mario: Dictionary = manifest.fighters.get("mario",{})
		if mario.get("base_height") != 128 or mario.get("animations",{}).has("domain"):
			failures.append("Mario must keep the shared body scale and ordinary enemy actions")
	# Both renderers must put the foot pivot on the visible stone floor after cropping.
	for renderer in ["res://battle/battle_scene.gd", "res://live/main.gd"]:
		var grounded = load(renderer).new()
		tree.root.add_child(grounded)
		await tree.process_frame
		for viewport in [Vector2(1280,720), Vector2(844,390), Vector2(704,238), Vector2(316,240)]:
			grounded.layout_for_size(viewport)
			var backdrop: TextureRect = grounded._arena.get_node("Backdrop")
			if backdrop.texture == null:
				var atlas := AtlasTexture.new()
				atlas.atlas = load("res://assets/battle/arena-atlas.png")
				atlas.region = Rect2(0,0,1182,665)
				backdrop.texture = atlas
			var texture_size := backdrop.texture.get_size()
			var factor := maxf(backdrop.size.x/texture_size.x, backdrop.size.y/texture_size.y)
			var crop_y := (backdrop.size.y-texture_size.y*factor)/2 if backdrop.stretch_mode == TextureRect.STRETCH_KEEP_ASPECT_COVERED else 0.0
			for fighter in grounded.fighters.values():
				var source_y: float = (fighter.position.y-backdrop.position.y-crop_y)/factor/texture_size.y
				if source_y < 0.82 or source_y > 0.94:
					failures.append("Feet must land on stone floor in %s at %s, source y=%s" % [renderer,viewport,source_y])
		grounded.queue_free()
		await tree.process_frame
	# Every new plate must project its authored root correctly, including wide crops.
	var arena = load("res://battle/arena.tscn").instantiate()
	tree.root.add_child(arena)
	await tree.process_frame
	var maps: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/maps.json"))
	for zone in maps.zones:
		for boss in [false,true]:
			arena.show_scene(zone.id,boss,"normal")
			var texture: Texture2D = arena.get_node("Backdrop").texture
			if texture.get_size() != Vector2(640,360): failures.append("Themed backgrounds must use the shared logical canvas")
			for view in [Vector2(1280,720),Vector2(844,390),Vector2(704,238),Vector2(316,240)]:
				var root: float = arena.layout_stage(view)
				var backdrop: TextureRect = arena.get_node("Backdrop")
				var projected: float = backdrop.position.y + backdrop.size.y * 0.87
				if absf(root-projected)>0.01 or root>view.y or root<view.y*0.80: failures.append("Themed plate floor/root must agree in every viewport")
	arena.queue_free()
	await tree.process_frame
	var scene_script = load("res://battle/battle_scene.gd")
	if scene_script == null:
		failures.append("Playable battle scene is missing")
		return failures
	tree.root.size = Vector2i(1280, 720)
	var scene = scene_script.new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.driver.set_process(false)
	# The prototype must also sample poses from the presentation driver, not wall time.
	var motion_event := {"kind":"attack","payload":{"side":"player","skill":"Attacco"},"visible_state":scene._visible.duplicate(true),"duration_ms":300}
	scene._on_event(motion_event)
	scene._on_progress(motion_event,150)
	var pose_texture = scene.fighters.player.sprite.texture
	scene.fighters.player._process(0.1)
	if scene.fighters.player.sprite.texture != pose_texture: failures.append("Prototype root and pose must follow the same presentation clock")
	scene._on_progress(motion_event,300)
	var at_contact: Vector2 = scene.fighters.player.position
	var hit_event := {"kind":"hit","payload":{"side":"enemy"},"duration_ms":300}
	scene._on_progress(hit_event,0)
	if scene.fighters.player.position.distance_to(at_contact)>0.01: failures.append("Attack-to-hit boundary must not jump the root")
	scene._on_progress(hit_event,299)
	if scene.fighters.player.position.distance_to(scene._home.player)>0.1: failures.append("Prototype return must decelerate at home")
	scene._on_progress(hit_event,300)
	if scene.fighters.player._kind != "idle": failures.append("Prototype recovery must finish with the idle pose")
	scene.reset_encounter("natural")
	var guard_event: Dictionary = motion_event.duplicate(true)
	guard_event.payload.skill = "Scudo"
	scene._on_event(guard_event)
	scene._on_progress(guard_event,150)
	scene._sequence_finished()
	if scene.fighters.player._kind != "idle": failures.append("Non-damaging skills must recover even without a hit event")
	scene.reset_encounter("natural")
	var accepted := [0]
	scene.command_accepted.connect(func(_id: int): accepted[0] += 1)
	scene.reset_encounter("natural")
	scene.submit_command({"type": "attack"})
	var committed: Dictionary = scene.snapshot()
	scene.submit_command({"type": "attack"})
	if accepted[0] != 1 or scene.snapshot() != committed: failures.append("Repeated input must not commit a second action during presentation")
	scene.reset_encounter("domain")
	scene.driver.advance(0.6)
	scene.set_hidden(true)
	var paused: float = scene.driver.event_elapsed_ms
	scene.driver.advance(20)
	scene.submit_command({"type": "attack"})
	if scene.driver.event_elapsed_ms != paused or accepted[0] != 1: failures.append("Hidden battle must reject actions and freeze cinematic time")
	scene.set_hidden(false)
	scene.reset_encounter("natural")
	var fresh: Dictionary = scene.snapshot()
	scene.driver.advance(100)
	if scene.snapshot() != fresh or scene.current_arena_phase != "normal": failures.append("Reset must cancel old effects and restore the normal arena")
	if scene.require_media("res://missing-video.ogv"): failures.append("Missing battle media must produce a recoverable error")
	scene.submit_command({"type": "attack"})
	if accepted[0] != 1: failures.append("Media failure must keep commands disabled")
	scene.retry_media()
	if not scene.can_act(): failures.append("Retry must restore a playable battle")
	scene.reset_encounter("ultima")
	scene.submit_command({"type": "ultima"})
	scene.driver.advance(0.2)
	if not scene.player_hp_label.text.begins_with("383"): failures.append("Coin must conceal its HP result before reveal")
	scene.driver.advance(0.11)
	if not scene.player_hp_label.text.begins_with("395"): failures.append("Coin must reveal the HP result at the source 300ms beat")
	scene.driver.advance(100)
	var full: Dictionary = scene.snapshot()
	scene.set_reduced_effects(true)
	scene.reset_encounter("ultima")
	scene.submit_command({"type": "ultima"})
	scene.driver.advance(100)
	if scene.snapshot() != full: failures.append("Reduced playback must not alter combat state or RNG outcomes")
	for viewport in [Vector2(1280,720), Vector2(844,390), Vector2(740,360)]:
		scene.layout_for_size(viewport)
		for button in scene.action_buttons.values():
			var rect: Rect2 = button.get_rect()
			if rect.size.y < 44 or rect.size.x < 44 or not Rect2(Vector2.ZERO, viewport).encloses(rect): failures.append("Touch controls must fit at least44 logical pixels inside " + str(viewport))
	# Run a whole deterministic encounter through both playback settings.
	var outcomes: Array = []
	for reduced in [false,true]:
		seed(771)
		scene.set_reduced_effects(reduced)
		scene._fast = reduced
		scene.reset_encounter("natural")
		for turn in 12:
			scene.driver.advance(100)
			if not scene.snapshot().outcome.is_empty(): break
			scene.submit_command({"type":"attack"})
		scene.driver.advance(100)
		outcomes.append(scene.snapshot())
	if outcomes[0] != outcomes[1] or outcomes[0].outcome != "victory": failures.append("Complete fast/reduced battle must preserve the natural RNG result")
	for replay in 10:
		scene.reset_encounter("domain")
		scene.driver.advance(2)
		scene.reset_encounter("ultima")
		# Keep the enemy alive to exercise the existing two-turn death deadline.
		scene._state.player_stats.attack = 1
		scene.submit_command({"type":"ultima"})
		scene.driver.advance(100)
		scene.submit_command({"type":"attack"})
		scene.driver.advance(100)
		scene.submit_command({"type":"attack"})
		scene.driver.advance(100)
		if scene.snapshot().outcome != "defeat": failures.append("Ultima deadline must defeat the player on each replay")
		scene.reset_encounter("natural")
		scene._case = "qa-flee"
		scene._random_values = [0.9]
		scene._random_index = 0
		scene.submit_command({"type":"flee"})
		scene.driver.advance(100)
		if scene.snapshot().outcome != "fled": failures.append("Flee must terminate without rewards on each replay")
		await tree.process_frame
		await tree.create_timer(0.05).timeout
	scene.safe_insets = Vector4(44,0,34,21)
	scene.layout_for_size(Vector2(844,390))
	for button in scene.action_buttons.values():
		if not Rect2(44,0,844-44-34,390-21).encloses(button.get_rect()): failures.append("Controls must respect landscape safe areas")
	scene._option_selected(0)
	scene.reset_encounter("natural")
	if not scene._muted: failures.append("Reset must retain mute preference")
	scene._option_selected(0)
	scene.queue_free()
	await tree.process_frame
	# Give the real audio mixer a block to release stopped MP3 playbacks before exit.
	await tree.create_timer(0.1).timeout
	return failures
