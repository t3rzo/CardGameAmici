extends Control

signal command_accepted(command_id: int)
signal summary_changed(text: String)
const Resolver = preload("res://battle/battle_resolver.gd")
const Ugo = preload("res://battle/ugo_rules.gd")
const Presentation = preload("res://battle/presentation.gd")
const Arena = preload("res://battle/arena.tscn")
const MEDIA := "res://assets/battle/domain-hands.ogv"
const GOLD := Color("d8b76c")
const IVORY := Color("f1eadb")

var encounter: Dictionary
var driver: Node
var action_buttons: Dictionary = {}
var fighters: Dictionary = {}
var player_hp_label: Label
var rotate_prompt: PanelContainer
var current_arena_phase := "normal"
var media_state := "loading"
var safe_insets := Vector4.ZERO
var _resolver := Resolver.new()
var _ugo := Ugo.new()
var _state: Dictionary = {}
var _visible: Dictionary = {}
var _meta: Dictionary = {}
var _demos: Array = []
var _random_values: Array = []
var _random_index := 0
var _case := "natural"
var _presenting := false
var _hidden := false
var _portrait := false
var _reduced := false
var _muted := false
var _needs_audio_tap := false
var _fast := false
var _accepted := 0
var _arena: Control
var _backdrop: TextureRect
var _header: Label
var _status: Label
var _phase: Label
var _phase_backdrop: Panel
var _status_backdrop: Panel
var _stats: Label
var _player_panel: Panel
var _enemy_panel: Panel
var _panels: Dictionary = {}
var _scenario: OptionButton
var _options: MenuButton
var _reset: Button
var _retry: Button
var _details: PanelContainer
var _details_text: Label
var _details_close: Button
var _cinematic: Control
var _video: VideoStreamPlayer
var _cutin: TextureRect
var _domain_title: Label
var _domain_subtitle: Label
var _badge: Label
var _badge_until := 0.0
var _music: AudioStreamPlayer
var _sfx: AudioStreamPlayer
var _music_mode := ""
var _impact_beats: Dictionary = {}
var _slot_stops: Dictionary = {}
var _coin_revealed := false
var _domain_font: Font
var _volume := 0.5
var _home: Dictionary = {}
var _active_attacker := ""
var _dash := false
var _attack_pose := "attack"

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	encounter = JSON.parse_string(FileAccess.get_file_as_string("res://data/prototype_encounter.json"))
	_meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	_demos = JSON.parse_string(FileAccess.get_file_as_string("res://data/demo_cases.json"))
	_domain_font = load("res://assets/battle/fonts/Anton-Regular.ttf")
	_build_ui()
	driver = Presentation.new()
	add_child(driver)
	driver.event_started.connect(_on_event)
	driver.playback_progress.connect(_on_progress)
	driver.sequence_finished.connect(_sequence_finished)
	_music = AudioStreamPlayer.new()
	_music.volume_db = -14
	add_child(_music)
	_sfx = AudioStreamPlayer.new()
	_sfx.volume_db = -6
	add_child(_sfx)
	AudioServer.set_bus_volume_db(0,linear_to_db(_volume))
	_video.finished.connect(func(): _video.stop())
	require_media(MEDIA)
	layout_for_size(get_viewport_rect().size)
	reset_encounter("natural")

func _style(background: Color, border: Color = GOLD) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = background
	box.border_color = border
	box.set_border_width_all(1)
	box.set_corner_radius_all(7)
	box.content_margin_left = 10
	box.content_margin_right = 10
	return box

func _text(text: String, font_size: int = 18) -> Label:
	var label := Label.new()
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.add_theme_color_override("font_color", IVORY)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label

func _button(text: String, action: Callable) -> Button:
	var button := Button.new()
	button.text = text
	button.add_theme_font_size_override("font_size", 18)
	button.add_theme_color_override("font_color", IVORY)
	button.add_theme_stylebox_override("normal", _style(Color("192434")))
	button.add_theme_stylebox_override("hover", _style(Color("2c394a"), Color("f7d796")))
	button.add_theme_stylebox_override("pressed", _style(Color("40503e")))
	button.add_theme_stylebox_override("disabled", _style(Color("121b29"), Color("5c605b")))
	button.pressed.connect(action)
	add_child(button)
	return button

func _build_panel(side: String) -> Panel:
	var panel := Panel.new()
	panel.add_theme_stylebox_override("panel", _style(Color(0.035, 0.055, 0.08, 0.94), GOLD if side == "player" else Color("9c755c")))
	add_child(panel)
	var data: Dictionary = encounter.card if side == "player" else encounter.enemy
	var name_label := _text(str(data.name).to_upper(), 18)
	panel.add_child(name_label)
	var photo := TextureRect.new()
	photo.texture = load(data.portrait)
	photo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	photo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	photo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(photo)
	var hp := _text("", 16)
	panel.add_child(hp)
	var bar := ProgressBar.new()
	bar.show_percentage = false
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar.add_theme_stylebox_override("background", _style(Color("141d25"), Color("33433a")))
	bar.add_theme_stylebox_override("fill", _style(Color("4eb575") if side == "player" else Color("d16c58"), Color.TRANSPARENT))
	panel.add_child(bar)
	var info := _text("", 15)
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	panel.add_child(info)
	var inspect := Button.new()
	inspect.flat = true
	inspect.tooltip_text = "Passive e statistiche" if side == "player" else "Caratteristiche del nemico"
	inspect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	inspect.pressed.connect(func(): _show_details(side))
	panel.add_child(inspect)
	_panels[side] = {"panel": panel, "name": name_label, "photo": photo, "hp": hp, "bar": bar, "info": info}
	if side == "player": player_hp_label = hp
	return panel

func _build_ui() -> void:
	var background := ColorRect.new()
	background.color = Color("080e18")
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	background.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(background)
	_arena = Arena.instantiate()
	add_child(_arena)
	_backdrop = _arena.get_node("Backdrop")
	fighters = {"player": _arena.get_node("Player"), "enemy": _arena.get_node("Enemy")}
	fighters.player.configure(_meta.fighters.ugo)
	fighters.enemy.configure(_meta.fighters.matteo)
	_header = _text("FORESTA DI MARZABOT · PROTOTIPO", 16)
	add_child(_header)
	_status = _text("", 15)
	_status.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_status.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_status_backdrop = Panel.new()
	_status_backdrop.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_status_backdrop.add_theme_stylebox_override("panel", _style(Color(0.025,0.04,0.065,0.9),Color.TRANSPARENT))
	add_child(_status_backdrop)
	add_child(_status)
	_phase = _text("", 18)
	_phase.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_phase_backdrop = Panel.new()
	_phase_backdrop.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_phase_backdrop.add_theme_stylebox_override("panel", _style(Color(0.025,0.04,0.065,0.88),Color.TRANSPARENT))
	add_child(_phase_backdrop)
	add_child(_phase)
	_stats = _text("DATI DI PROVA · nessun premio o salvataggio", 12)
	add_child(_stats)
	_player_panel = _build_panel("player")
	_enemy_panel = _build_panel("enemy")
	for pair in [["attack", "Attacca"], ["skill", "Abilità"], ["ultima", "Ultima puntata"], ["flee", "Fuggi"]]:
		var kind: String = pair[0]
		action_buttons[kind] = _button(pair[1], func(): submit_command({"type": kind}))
	_reset = _button("Riprova", func(): reset_encounter(_case))
	_retry = _button("Riprova il caricamento", retry_media)
	_retry.hide()
	_scenario = OptionButton.new()
	_scenario.add_item("Scontro naturale")
	for demo in _demos: _scenario.add_item(demo.label)
	_scenario.add_theme_font_size_override("font_size", 14)
	_scenario.item_selected.connect(func(index: int):
		_resume_audio()
		reset_encounter("natural" if index == 0 else _demos[index - 1].id))
	add_child(_scenario)
	_options = MenuButton.new()
	_options.text = "Opzioni"
	_options.add_theme_font_size_override("font_size", 15)
	var popup := _options.get_popup()
	popup.add_check_item("Audio disattivato", 0)
	popup.add_check_item("Effetti ridotti", 1)
	popup.add_check_item("Animazioni rapide ×2", 2)
	popup.add_item("Riprendi audio", 3)
	popup.add_separator()
	popup.add_radio_check_item("Volume25%",10)
	popup.add_radio_check_item("Volume50%",11)
	popup.add_radio_check_item("Volume100%",12)
	popup.set_item_checked(6,true)
	popup.id_pressed.connect(_option_selected)
	_options.pressed.connect(_resume_audio)
	add_child(_options)
	_build_cinematic()
	_build_details()
	rotate_prompt = PanelContainer.new()
	rotate_prompt.add_theme_stylebox_override("panel", _style(Color("0b1420")))
	var rotate := _text("Ruota il telefono\nper il combattimento in orizzontale.\nLo scontro rimane in pausa.", 24)
	rotate.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rotate.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rotate.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	rotate_prompt.add_child(rotate)
	add_child(rotate_prompt)

func _build_cinematic() -> void:
	_cinematic = Control.new()
	_cinematic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_arena.add_child(_cinematic)
	_video = VideoStreamPlayer.new()
	_video.expand = true
	_video.volume = 0
	_video.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_cinematic.add_child(_video)
	_cutin = TextureRect.new()
	_cutin.texture = load(encounter.card.portrait)
	_cutin.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_cutin.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_cutin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_cinematic.add_child(_cutin)
	_domain_title = _text("", 52)
	_domain_title.add_theme_font_override("font", _domain_font)
	_domain_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_cinematic.add_child(_domain_title)
	_domain_subtitle = _text("Sindrome del giocatore sfrenato", 14)
	_domain_subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_cinematic.add_child(_domain_subtitle)
	_cinematic.hide()
	_badge = _text("", 34)
	_badge.add_theme_font_override("font", _domain_font)
	_badge.add_theme_color_override("font_color", Color("f4d887"))
	_badge.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_badge.add_theme_color_override("font_shadow_color", Color("080e18"))
	_badge.add_theme_constant_override("shadow_offset_x", 2)
	_badge.add_theme_constant_override("shadow_offset_y", 3)
	_arena.add_child(_badge)

func _build_details() -> void:
	_details = PanelContainer.new()
	_details.add_theme_stylebox_override("panel", _style(Color("101d2a")))
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 12)
	_details.add_child(box)
	_details_text = _text("", 17)
	_details_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	box.add_child(scroll)
	_details_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(_details_text)
	_details_close = Button.new()
	_details_close.text = "Chiudi dettagli"
	_details_close.custom_minimum_size.y = 44
	_details_close.pressed.connect(_hide_details)
	box.add_child(_details_close)
	_details.hide()
	add_child(_details)

func _place(control: Control, x: float, y: float, width: float, height: float) -> void:
	control.position = Vector2(x, y)
	control.size = Vector2(maxf(0, width), maxf(0, height))

func layout_for_size(view: Vector2) -> void:
	var left := 12.0 + safe_insets.x
	var right := view.x - 12.0 - safe_insets.z
	var top := maxf(8, safe_insets.y)
	var bottom := view.y - maxf(8, safe_insets.w)
	var compact := view.x < 1050
	var header_h := 44.0
	var action_y := bottom - 54
	var stage_y := top + header_h
	var stage_h := maxf(90, action_y - stage_y - 12)
	var panel_w := 204.0
	var stage_x := left if compact else left + panel_w + 12
	var stage_w := right - left if compact else right - left - 2 * (panel_w + 12)
	_place(_header, left, top, maxf(180, right - left - 390), 22)
	_place(_stats, left, top + 23, maxf(180, right - left - 390), 18)
	_place(_scenario, right - 296, top, 204, 44)
	_place(_options, right - 88, top, 88, 44)
	_place(_arena, stage_x, stage_y, stage_w, stage_h)
	var ground: float = _arena.layout_stage(Vector2(stage_w,stage_h))
	var fighter_height := minf(220, stage_h * (0.56 if compact else 0.47))
	for side in ["player", "enemy"]:
		fighters[side].position = Vector2(stage_w * (0.25 if side == "player" else 0.75), ground)
		_home[side] = fighters[side].position
		fighters[side].set_display_height(fighter_height)
		var panel: Dictionary = _panels[side]
		if compact:
			var width := minf(282, (right - left - 24) / 2)
			_place(panel.panel, left if side == "player" else right - width, stage_y + 4, width, 60)
			_place(panel.photo, 6, 7, 42, 46)
			_place(panel.name, 55, 5, width - 62, 20)
			panel.name.add_theme_font_size_override("font_size", 14)
			_place(panel.hp, 55, 30, width - 62, 20)
			panel.hp.add_theme_font_size_override("font_size", 14)
			_place(panel.bar, 55, 26, width - 62, 5)
			panel.info.hide()
		else:
			_place(panel.panel, left if side == "player" else right - panel_w, stage_y, panel_w, stage_h)
			_place(panel.name, 12, 12, panel_w - 24, 26)
			panel.name.add_theme_font_size_override("font_size", 17)
			_place(panel.photo, 12, 48, panel_w - 24, minf(250, stage_h * 0.48))
			var hp_y := minf(250, stage_h * 0.48) + 62
			_place(panel.hp, 12, hp_y, panel_w - 24, 26)
			panel.hp.add_theme_font_size_override("font_size", 17)
			_place(panel.bar, 12, hp_y + 29, panel_w - 24, 8)
			_place(panel.info, 12, hp_y + 52, panel_w - 24, maxf(40, stage_h - hp_y - 64))
			panel.info.show()
	var gap := 8.0
	var button_w := (right - left - 3 * gap) / 4
	var keys := ["attack", "skill", "ultima", "flee"]
	for index in 4:
		_place(action_buttons[keys[index]], left + index * (button_w + gap), action_y, button_w, 54)
		action_buttons[keys[index]].add_theme_font_size_override("font_size", 16 if compact else 19)
	_place(_phase, stage_x + stage_w * (0.34 if compact else 0.25), stage_y + (68 if compact else 10), stage_w * (0.32 if compact else 0.5), 28)
	_phase.add_theme_font_size_override("font_size",16 if compact else 18)
	_place(_phase_backdrop,_phase.position.x-4,_phase.position.y, _phase.size.x+8,28)
	_place(_status, stage_x + 8, stage_y + stage_h - 40, stage_w - 16, 38)
	_place(_status_backdrop,_status.position.x,_status.position.y,_status.size.x,38)
	_place(_reset, stage_x + stage_w / 2 - 70, stage_y + stage_h * 0.46, 140, 48)
	_place(_retry, stage_x + stage_w / 2 - 130, stage_y + stage_h * 0.55, 260, 48)
	_place(_cinematic, 0, 0, stage_w, stage_h)
	_place(_video, stage_w * 0.25, stage_h * 0.08, stage_w * 0.6, stage_h * 0.65)
	_place(_cutin, stage_w * 0.04, stage_h * 0.12, stage_w * 0.22, stage_h * 0.5)
	_place(_domain_title, stage_w * 0.12, stage_h * 0.34, stage_w * 0.8, 140)
	_domain_title.add_theme_font_size_override("font_size", 34 if compact else 52)
	_place(_domain_subtitle, stage_w * 0.12, stage_h * 0.75, stage_w * 0.8, 28)
	_place(_badge, 8, stage_h * 0.25, stage_w - 16, 86)
	var detail_w := minf(600, right - left - 24)
	_place(_details, (view.x - detail_w) / 2, top + 36, detail_w, minf(450, bottom - top - 70))
	_details_text.custom_minimum_size.x = detail_w - 24
	_place(rotate_prompt, 0, 0, view.x, view.y)
	_portrait = view.y > view.x
	rotate_prompt.visible = _portrait
	_sync_hidden()
	_update_controls()

func snapshot() -> Dictionary:
	return _state.duplicate(true)

func can_act() -> bool:
	return not _presenting and not _hidden and not _portrait and not _details.visible and media_state == "ready" and not _state.is_empty() and _state.phase == "player" and _state.outcome.is_empty()

func _random() -> float:
	if _case == "natural": return randf()
	var index := _random_index
	_random_index += 1
	return float(_random_values[index]) if index < _random_values.size() else 0.9

func reset_encounter(case_id: String) -> void:
	_resume_audio()
	driver.cancel()
	_music.stop()
	_music_mode = ""
	_sfx.stop()
	_video.stop()
	_cinematic.hide()
	_badge.hide()
	_badge.scale = Vector2.ONE
	_details.hide()
	_case = case_id
	_random_index = 0
	_random_values = []
	_restore_positions()
	var result: Dictionary
	if case_id == "natural":
		result = _resolver.create(encounter, encounter.skill_presets[0].keys)
	else:
		var selected: Dictionary = {}
		for demo in _demos:
			if demo.id == case_id: selected = demo
		if selected.is_empty():
			_case = "natural"
			result = _resolver.create(encounter, encounter.skill_presets[0].keys)
		else:
			_random_values = selected.random_values.duplicate()
			result = {"state": selected.initial_state.duplicate(true), "events": selected.initial_events.duplicate(true)}
	_state = result.state
	_visible = _state.duplicate(true)
	_set_arena_phase("normal")
	for fighter in fighters.values(): fighter.play_action("idle", {})
	_status.text = "Scontro naturale · dati sintetici" if _case == "natural" else "Dimostrazione con stato e casualità controllati"
	_render_state(_visible)
	_play(result.events)
	_sync_hidden()

func submit_command(command: Dictionary) -> void:
	if not can_act(): return
	_resume_audio()
	var result: Dictionary = _resolver.resolve(_state, command, Callable(self, "_random"))
	if not result.accepted: return
	_state = result.state
	_accepted += 1
	_presenting = true
	_update_controls()
	command_accepted.emit(_accepted)
	_play(result.events)

func _play(events: Array) -> void:
	var queue: Array[Dictionary] = []
	queue.assign(events)
	_presenting = true
	_update_controls()
	driver.playback_speed = 2.0 if _fast else 1.0
	for fighter in fighters.values(): fighter.playback_speed = (2.0 if _fast else 1.0) * (2.8 if _reduced else 1.0)
	driver.play_events(queue, _reduced)

func _sequence_finished() -> void:
	for fighter in fighters.values(): fighter.finish_sampled_action()
	_presenting = false
	_cinematic.hide()
	_video.stop()
	_render_state(_state)
	_update_controls()

func _render_state(value: Dictionary) -> void:
	_visible = value.duplicate(true)
	if _visible.is_empty(): return
	for side in ["player", "enemy"]:
		var hp: float = value.player_hp if side == "player" else value.enemy_hp
		var maximum: float = value.max_player_hp if side == "player" else value.enemy_stats.health
		_panels[side].hp.text = "%d / %d HP" % [maxi(0, int(hp)), int(maximum)]
		_panels[side].bar.max_value = maximum
		_panels[side].bar.value = maxf(0, hp)
	var stats: Dictionary = _ugo.ugo_stats(value.player_stats, value.ugo)
	var die := "—" if value.ugo.die == null else str(int(value.ugo.die.face))
	_panels.player.info.text = "Fortuna %d%%\nCarica %d/2 · Dado %s\n\nATK %.1f · DIF %.1f\nATK accumulato +%d%%\n\nTocca per passive e statistiche" % [value.ugo.luck, value.ugo.charge, die, stats.attack, stats.defense, value.ugo.attack_bonus]
	_panels.enemy.info.text = "Attacco base\nATK %d · DIF %d\n\nNessuna passiva definita.\n\nTocca per i dettagli" % [value.enemy_stats.attack, value.enemy_stats.defense]
	var phase: String = _ugo.ugo_phase(value.ugo)
	_phase.text = "Turno %d · Fortuna %d%%" % [value.ugo.turn, value.ugo.luck] if phase == "normal" else "%s · %d turni" % [phase.to_upper(), _ugo.ugo_turns(value.ugo)]
	if not value.outcome.is_empty():
		_status.text = "Scontro di prova concluso. Nessun premio o salvataggio."
	_update_controls()
	summary_changed.emit("Ugo e Cesarini %d/%d HP; Matteo Iazzetta %d/%d HP; turno%d; Fortuna%d%%; %s; %s" % [maxi(0,value.player_hp),value.max_player_hp,maxi(0,value.enemy_hp),value.enemy_stats.health,value.ugo.turn,value.ugo.luck,phase,value.outcome])

func _update_controls() -> void:
	if action_buttons.is_empty(): return
	var ready := can_act()
	for button in action_buttons.values(): button.disabled = not ready
	if not _state.is_empty():
		var key: String = _state.skill_keys[int(_state.skill_index)]
		action_buttons.skill.text = _state.skill_defs[key].nome + (" · %d" % _state.cooldown if _state.cooldown > 0 else "")
		action_buttons.skill.disabled = not ready or _state.cooldown > 0
		action_buttons.ultima.disabled = not ready or not _ugo.can_use_ultima(_state.ugo)
		action_buttons.ultima.tooltip_text = "Fortuna≥60%, due dadi negativi, una slot mancata; prima di agire."
	_reset.visible = not _visible.is_empty() and not _visible.outcome.is_empty() and not _presenting
	_retry.visible = media_state == "error"

func _on_event(event: Dictionary) -> void:
	_render_state(event.visible_state)
	if event.kind != "domain":
		_cinematic.hide()
		_video.stop()
	match str(event.kind):
		"arena_phase": _set_arena_phase(str(event.payload.phase))
		"attack":
			_restore_positions()
			_active_attacker = str(event.payload.side)
			_dash = event.payload.skill in ["Attacco", "Attacco base", "Furia"]
			_attack_pose = "attack" if event.payload.skill in ["Attacco", "Attacco base"] else "skill"
			fighters[event.payload.side].sample_action(_attack_pose,0,float(event.duration_ms))
			_status.text = str(event.payload.skill)
		"die":
			_badge.text = "DADO %d" % event.payload.face
			_badge.show()
			_badge_until = driver.active_time_ms + 1600
			_play_sfx("dice-six" if event.payload.face == 6 else "dice-positive" if event.payload.positive else "dice-negative")
			if event.payload.get("failed_opening",false): _status.text = "Apertura fallita: carica a0/2."
		"hit":
			fighters[event.payload.side].play_action("hit", event.payload)
			_status.text = "%s: −%d HP%s" % ["Nemico" if event.payload.side == "enemy" else "Giocatore", event.payload.damage, " · cura +%d" % event.payload.healed if event.payload.get("healed",0)>0 else ""]
			_play_sfx("critical" if event.payload.critical else "normal")
		"status":
			_status.text = str(event.payload.text)
			if event.payload.text in ["Testa", "Croce"]:
				_badge.text = str(event.payload.text).to_upper()
				_badge_until = driver.active_time_ms + 350
		"domain":
			_set_arena_phase("domain")
			_cinematic.show()
			_badge.hide()
			_domain_title.text = ""
			_domain_subtitle.hide()
			_impact_beats.clear()
			_video.play()
			_play_sfx("domain")
			_play_music("domain")
			_status.text = "Espansione del dominio"
		"slot":
			_set_arena_phase("normal")
			_play_music("")
			_play_sfx("slot-spin")
			_slot_stops.clear()
			_badge.show()
			_badge_until = INF
			_status.text = "Slot del dominio"
		"jackpot":
			_badge.text = "JACKPOT"
			_badge.show()
			_badge_until = driver.active_time_ms + 2000
			_set_arena_phase("jackpot")
			_play_sfx("jackpot")
			_play_music("jackpot")
		"coin":
			_coin_revealed = false
			_badge.text = "ULTIMA PUNTATA\n?"
			_badge.show()
			_badge_until = INF
			_play_sfx("coin")
		"outcome":
			_restore_positions()
			_badge.scale = Vector2.ONE
			_badge.text = "VITTORIA" if event.payload.outcome == "victory" else "FUGA RIUSCITA" if event.payload.outcome == "fled" else "SCONFITTA"
			_badge.show()
			_badge_until = INF
			_play_music("")
			if event.payload.outcome != "fled": fighters["enemy" if event.payload.outcome == "victory" else "player"].play_action("defeat", {})
			if event.payload.outcome == "defeat": _play_sfx("death")

func _on_progress(event: Dictionary, elapsed_ms: float) -> void:
	if event.kind == "attack" and not _active_attacker.is_empty():
		# Reserve the last 40% of the clip for the impact/recovery phase.
		fighters[_active_attacker].sample_action(_attack_pose,elapsed_ms*0.6,float(event.duration_ms))
		if _dash:
			var target := "enemy" if _active_attacker == "player" else "player"
			var from: Vector2 = _home[_active_attacker]
			var contact: Vector2 = _home[target] + Vector2(-90 if target == "enemy" else 90,0)
			var progress := elapsed_ms/maxf(1,float(event.duration_ms))
			fighters[_active_attacker].position = from.lerp(contact,smoothstep(0.2,0.85,progress))
	elif event.kind == "hit" and not _active_attacker.is_empty():
		var duration := maxf(1,float(event.duration_ms))
		fighters[_active_attacker].sample_action(_attack_pose,duration*0.6+elapsed_ms*0.4,duration)
		fighters[event.payload.side].sample_action("hit",elapsed_ms,duration)
		if _dash:
			var target := "enemy" if _active_attacker == "player" else "player"
			var contact: Vector2 = _home[target] + Vector2(-90 if target == "enemy" else 90,0)
			fighters[_active_attacker].position = contact.lerp(_home[_active_attacker],smoothstep(0.1,1.0,elapsed_ms/duration))
	elif event.kind == "domain":
		_domain_title.text = "DOMAIN\nEXPANSION" if elapsed_ms >=1250 else "DOMAIN" if elapsed_ms >=600 else ""
		_domain_subtitle.visible = elapsed_ms >=1550
		for beat in [600,1250]:
			if elapsed_ms >=beat and not _impact_beats.has(beat):
				_impact_beats[beat] = true
				_play_sfx("domain-impact")
		_cinematic.modulate.a = minf(1, maxf(0,(2500-elapsed_ms)/200))
	elif event.kind == "slot":
		var digits: Array[String] = []
		for reel in 3:
			var stop: int = [1500,2100,2700][reel]
			digits.append(str(int(event.payload.reels[reel])) if elapsed_ms>=stop else str((int(elapsed_ms/(42+reel*5))*7+reel*3)%10))
			if elapsed_ms>=stop and not _slot_stops.has(reel):
				_slot_stops[reel] = true
				_play_sfx("slot-stop")
		_badge.text = "   ".join(digits)
	elif event.kind == "coin":
		if elapsed_ms>=300:
			_badge.text = "TESTA" if event.payload.heads else "CROCE"
			if not _coin_revealed:
				_coin_revealed = true
				_render_state(_state)
				_play_sfx("heads" if event.payload.heads else "tails")
	elif event.kind == "jackpot" and not _reduced:
		_badge.pivot_offset = _badge.size/2
		_badge.scale = Vector2.ONE * (1+sin(elapsed_ms*0.012)*0.025)

func _set_arena_phase(phase: String) -> void:
	current_arena_phase = phase
	var region: Array = _meta.arena.domain if phase in ["domain","jackpot"] else _meta.arena.normal
	var atlas := AtlasTexture.new()
	atlas.atlas = load(_meta.arena.texture)
	atlas.region = Rect2(region[0],region[1],region[2],region[3])
	_backdrop.texture = atlas
	_arena.get_node("Tint").color = Color(0.2,0.55,0.25,0.08) if phase == "jackpot" else Color.TRANSPARENT
	if phase not in ["domain","jackpot"]: _play_music("")

func _process(_delta: float) -> void:
	if driver == null or _hidden or _portrait: return
	if _badge.visible and driver.active_time_ms >=_badge_until: _badge.hide()
	if _music != null: _music.volume_db = -28 if _sfx.playing else -10

func _play_sfx(name: String) -> void:
	if _muted or _hidden or _needs_audio_tap: return
	var path := "res://assets/battle/audio/%s.mp3" % name
	if ResourceLoader.exists(path):
		_sfx.stream = load(path)
		_sfx.play()

func _play_music(mode: String) -> void:
	if _music == null or mode == _music_mode: return
	_music_mode = mode
	_music.stop()
	if mode.is_empty(): return
	var stream: AudioStreamMP3 = load("res://assets/battle/audio/%s-music.mp3" % mode).duplicate()
	stream.loop = true
	_music.stream = stream
	_music.play()
	_music.stream_paused = _hidden or _needs_audio_tap

func _resume_audio() -> void:
	if _hidden or _portrait: return
	_needs_audio_tap = false
	if _music != null: _music.stream_paused = false
	if _sfx != null: _sfx.stream_paused = false

func set_hidden(value: bool) -> void:
	_hidden = value
	if value: _needs_audio_tap = true
	_sync_hidden()

func _sync_hidden() -> void:
	if driver == null: return
	var paused := _hidden or _portrait or _details.visible or media_state == "error"
	driver.set_hidden(paused)
	for fighter in fighters.values(): fighter.suspended = paused
	_video.paused = paused
	if _music != null: _music.stream_paused = paused or _needs_audio_tap
	if _sfx != null: _sfx.stream_paused = paused or _needs_audio_tap
	_update_controls()

func set_reduced_effects(value: bool) -> void:
	_reduced = value
	_options.get_popup().set_item_checked(1,value)

func _option_selected(id: int) -> void:
	_resume_audio()
	if id == 0:
		_muted = not _muted
		AudioServer.set_bus_mute(0,_muted)
		_options.get_popup().set_item_checked(0,_muted)
	elif id == 1: set_reduced_effects(not _reduced)
	elif id == 2:
		_fast = not _fast
		_options.get_popup().set_item_checked(2,_fast)
	elif id == 3: _resume_audio()
	elif id in [10,11,12]:
		_volume = 0.25 if id == 10 else 0.5 if id == 11 else 1.0
		AudioServer.set_bus_volume_db(0,linear_to_db(_volume))
		for index in range(5,8): _options.get_popup().set_item_checked(index,index == id-5)

func _restore_positions() -> void:
	for side in _home: fighters[side].position = _home[side]
	_active_attacker = ""
	_dash = false

func require_media(path: String) -> bool:
	_video.stop()
	if not ResourceLoader.exists(path):
		media_state = "error"
		_status.text = "Filmato non disponibile. Riprova il caricamento."
		_sync_hidden()
		return false
	var resource = load(path)
	if not resource is VideoStream:
		media_state = "error"
		_status.text = "Formato del filmato non supportato. Riprova."
		_sync_hidden()
		return false
	_video.stream = resource
	media_state = "ready"
	_sync_hidden()
	return true

func retry_media() -> void:
	if require_media(MEDIA):
		_status.text = "Caricamento ripristinato."
		if driver.current_event.get("kind","") == "domain": _video.play()

func _show_details(side: String) -> void:
	if _visible.is_empty(): return
	_resume_audio()
	if side == "player":
		_details_text.text = "UGO E CESARINI\n\nFortuna %d%% · ATK accumulato +%d%%\nCarica %d/2 · Dadi negativi %d · Slot mancate %d\n\nVolontà Ludopatica: ogni colpo aumenta ATK e Fortuna. Il critico cura se entrambi sono vivi.\n\nScommettitore nato: un dado prima del primo attacco del turno, condiviso da Rapidità.\n\nIl dominio dura due turni e termina con la slot. Ultima puntata richiede Fortuna≥60%%, due negativi e una slot mancata, prima di agire." % [_visible.ugo.luck,_visible.ugo.attack_bonus,_visible.ugo.charge,_visible.ugo.negatives,_visible.ugo.failed_slots]
	else:
		_details_text.text = "MATTEO IAZZETTA\n\nAttacco base\nATK %d · DIF %d · VEL %d\n\nNessuna passiva o dominio definito per questo nemico.\n\nIl prototipo conserva le regole esistenti e non assegna premi." % [_visible.enemy_stats.attack,_visible.enemy_stats.defense,_visible.enemy_stats.speed]
	_details.show()
	_sync_hidden()

func _hide_details() -> void:
	_details.hide()
	_sync_hidden()
	_resume_audio()

func _exit_tree() -> void:
	if driver != null: driver.cancel()
	if _music != null: _music.stop()
	if _sfx != null: _sfx.stop()
