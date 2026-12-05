extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var fighter = load("res://battle/fighter.tscn").instantiate()
	tree.root.add_child(fighter)
	await tree.process_frame
	var metadata: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	var info: Dictionary = metadata.fighters.ugo.duplicate(true)
	# A burst is sampled once across the actual journey, never repeated like a jog.
	info.locomotion = {"mode":"burst"}
	info.animations.advance = info.animations.attack.duplicate(true)
	info.animations.retreat = info.animations.hit.duplicate(true)
	fighter.configure(info)
	fighter.sample_locomotion(35,100,false)
	if fighter._kind != "advance": failures.append("A burst approach must use the actor's own advance drawing")
	var outbound = fighter.sprite.texture
	fighter.sample_locomotion(135,100,true)
	if fighter._kind != "retreat" or fighter.sprite.texture == outbound: failures.append("Return movement must use the dedicated backstep")
	if fighter.sprite.flip_h: failures.append("A backstep must keep facing the opponent")
	fighter.sample_locomotion(100,100,false)
	if fighter.sprite.texture.region != Rect2(info.animations.advance.frames[-1].region[0],info.animations.advance.frames[-1].region[1],info.animations.advance.frames[-1].region[2],info.animations.advance.frames[-1].region[3]): failures.append("A burst must finish at its last frame instead of looping at full distance")
	fighter.configure(metadata.fighters.ugo)
	fighter.sample_locomotion(135,100,true)
	if fighter._kind == "run" or fighter.sprite.flip_h: failures.append("A stored legacy loop must not play by default")
	var exception: Dictionary = metadata.fighters.ugo.duplicate(true)
	exception.locomotion = {"mode":"cycle"}
	fighter.configure(exception)
	fighter.sample_locomotion(135,100,true)
	if fighter._kind != "run" or not fighter.sprite.flip_h: failures.append("An explicitly selected cycle must remain available as a per-actor exception")
	info.idle_cycle = ["idle","mannerism"]
	info.animations.mannerism = info.animations.hit.duplicate(true)
	fighter.configure(info)
	var idle_seconds: float = info.animations.idle.frames.size()/float(info.animations.idle.fps)
	fighter.play_action_at("idle",(idle_seconds+0.12)*1000)
	var gesture_region: Array = info.animations.mannerism.frames[int(0.12*info.animations.mannerism.fps)].region
	if fighter._kind != "idle" or fighter.sprite.texture.region != Rect2(gesture_region[0],gesture_region[1],gesture_region[2],gesture_region[3]): failures.append("Personality gestures must alternate inside idle without starting a gameplay action")
	var held_texture = fighter.sprite.texture
	fighter.suspended = true
	fighter._process(0.1)
	if fighter.sprite.texture != held_texture: failures.append("Pause must also freeze the idle personality gesture")
	fighter.queue_free()
	await tree.process_frame
	return failures
