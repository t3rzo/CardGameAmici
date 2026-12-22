extends Control

const Live = preload("res://live/main.gd")
const Browser = preload("res://platform/browser.gd")
var battle: Control
var bridge: Node
var _last_aria := ""

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	battle = Live.new() if OS.has_feature("live_battle") else load("res://battle/battle_scene.tscn").instantiate()
	battle.summary_changed.connect(_announce)
	add_child(battle)
	bridge = Browser.new()
	add_child(bridge)
	bridge.visibility_changed.connect(battle.set_hidden)
	bridge.viewport_changed.connect(_resize)
	get_viewport().size_changed.connect(_resize)
	_resize()

func _resize() -> void:
	if bridge == null: return
	var info: Dictionary = bridge.viewport_info()
	var css_size := Vector2i(int(info.width),int(info.height))
	if OS.has_feature("web") and get_tree().root.content_scale_size != css_size:
		get_tree().root.content_scale_size = css_size
	battle.safe_insets = Vector4(info.safe_left,info.safe_top,info.safe_right,info.safe_bottom)
	battle.layout_for_size(Vector2(css_size))

func _announce(text: String) -> void:
	if text == _last_aria: return
	_last_aria = text
	if OS.has_feature("web"):
		JavaScriptBridge.eval("document.getElementById('canvas').setAttribute('aria-label',"+JSON.stringify(text)+");")
