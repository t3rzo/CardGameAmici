extends Control

const Browser = preload("res://platform/browser.gd")
const MEDIA := "res://assets/battle/domain-hands.ogv"
var encounter: Dictionary = {}
var state := "loading"
var fighter_slots: HBoxContainer
var rotate_prompt: PanelContainer
var attack: Button
var status: Label
var retry: Button
var video: VideoStreamPlayer
var bridge: Node
var _layout: VBoxContainer

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	encounter = JSON.parse_string(FileAccess.get_file_as_string("res://data/prototype_encounter.json"))
	_build_shell()
	bridge = Browser.new()
	add_child(bridge)
	bridge.visibility_changed.connect(func(hidden: bool): video.paused = hidden)
	get_viewport().size_changed.connect(_on_size_changed)
	_on_size_changed()
	retry_media()

func _label(text: String, size: int = 20) -> Label:
	var item := Label.new()
	item.text = text
	item.add_theme_font_size_override("font_size", size)
	item.add_theme_color_override("font_color", Color("e6e8de"))
	item.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return item

func _build_shell() -> void:
	var back := ColorRect.new()
	back.color = Color("0b111b")
	back.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(back)
	var margin := MarginContainer.new()
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "top", "right", "bottom"]:
		margin.add_theme_constant_override("margin_" + side, 24)
	add_child(margin)
	_layout = VBoxContainer.new()
	_layout.add_theme_constant_override("separation", 18)
	margin.add_child(_layout)
	_layout.add_child(_label("PROTOTIPO — DATI DI PROVA", 16))
	_layout.add_child(_label("Foresta di Marzabot", 32))
	var arena := HBoxContainer.new()
	arena.size_flags_vertical = Control.SIZE_EXPAND_FILL
	arena.add_theme_constant_override("separation", 24)
	_layout.add_child(arena)
	for side in ["player", "enemy"]:
		var panel := VBoxContainer.new()
		panel.custom_minimum_size.x = 220
		panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var data: Dictionary = encounter.card if side == "player" else encounter.enemy
		var stats: Dictionary = encounter.player_stats if side == "player" else encounter.enemy.stats
		panel.add_child(_label(str(data.name), 24))
		var portrait := TextureRect.new()
		portrait.texture = load(str(data.portrait))
		portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		portrait.custom_minimum_size = Vector2(180, 180)
		portrait.size_flags_vertical = Control.SIZE_EXPAND_FILL
		panel.add_child(portrait)
		panel.add_child(_label("HP %s  ·  ATK %s  ·  DIF %s" % [stats.health, stats.attack, stats.defense], 18))
		panel.add_child(_label("Fortuna 0% · Carica 0/2" if side == "player" else "Attacco base · Nessuna passiva definita", 18))
		arena.add_child(panel)
		if side == "player":
			var centre := VBoxContainer.new()
			centre.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			centre.custom_minimum_size.x = 400
			arena.add_child(centre)
			video = VideoStreamPlayer.new()
			video.expand = true
			video.custom_minimum_size.y = 260
			video.size_flags_vertical = Control.SIZE_EXPAND_FILL
			video.volume = 0
			centre.add_child(video)
			fighter_slots = HBoxContainer.new()
			fighter_slots.alignment = BoxContainer.ALIGNMENT_CENTER
			fighter_slots.add_theme_constant_override("separation", 100)
			centre.add_child(fighter_slots)
			for text in ["Fighter giocatore", "Fighter nemico"]:
				var slot := _label(text, 16)
				slot.custom_minimum_size.x = 150
				fighter_slots.add_child(slot)
	status = _label("Caricamento della sequenza…", 18)
	_layout.add_child(status)
	var actions := HBoxContainer.new()
	_layout.add_child(actions)
	attack = Button.new()
	attack.text = "Attacca — regole in preparazione"
	attack.disabled = true
	attack.custom_minimum_size.y = 48
	actions.add_child(attack)
	var preview := Button.new()
	preview.text = "Prova il filmato del dominio"
	preview.custom_minimum_size.y = 48
	preview.pressed.connect(func():
		if state == "ready": video.play())
	actions.add_child(preview)
	retry = Button.new()
	retry.text = "Riprova il caricamento"
	retry.custom_minimum_size.y = 48
	retry.pressed.connect(retry_media)
	actions.add_child(retry)
	rotate_prompt = PanelContainer.new()
	rotate_prompt.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var rotate := _label("Ruota il telefono per il combattimento in orizzontale.\nLo stato viene mantenuto.", 30)
	rotate.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rotate.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	rotate_prompt.add_child(rotate)
	add_child(rotate_prompt)

func _on_size_changed() -> void:
	if bridge != null:
		var info: Dictionary = bridge.viewport_info()
		layout_for_size(Vector2(info.width, info.height))

func layout_for_size(size: Vector2) -> void:
	rotate_prompt.visible = size.y > size.x

func load_media(path: String) -> bool:
	video.stop()
	attack.disabled = true
	if not ResourceLoader.exists(path):
		state = "error"
		status.text = "Filmato non disponibile. Riprova il caricamento."
		retry.show()
		return false
	var stream = load(path)
	if not stream is VideoStream:
		state = "error"
		status.text = "Formato del filmato non supportato. Riprova."
		retry.show()
		return false
	video.stream = stream
	state = "ready"
	status.text = "Shell Godot pronta · Nessun salvataggio o premio. Animazioni dei fighter da approvare."
	retry.hide()
	return true

func retry_media() -> void:
	load_media(MEDIA)
