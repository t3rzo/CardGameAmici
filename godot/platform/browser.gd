extends Node

signal visibility_changed(hidden: bool)
signal viewport_changed
var _document
var _visibility_callback
var _window
var _resize_callback

func _ready() -> void:
	if OS.has_feature("web"):
		_document = JavaScriptBridge.get_interface("document")
		_visibility_callback = JavaScriptBridge.create_callback(_on_visibility)
		_document.addEventListener("visibilitychange", _visibility_callback)
		_window = JavaScriptBridge.get_interface("window")
		_resize_callback = JavaScriptBridge.create_callback(func(_args: Array): viewport_changed.emit())
		_window.addEventListener("resize", _resize_callback)

func _exit_tree() -> void:
	if _document != null:
		_document.removeEventListener("visibilitychange", _visibility_callback)
	if _window != null:
		_window.removeEventListener("resize", _resize_callback)

func _on_visibility(_args: Array) -> void:
	visibility_changed.emit(bool(_document.hidden))

func viewport_info() -> Dictionary:
	var size := get_viewport().get_visible_rect().size
	var info := {"width": size.x, "height": size.y, "safe_left": 0, "safe_top": 0, "safe_right": 0, "safe_bottom": 0}
	if OS.has_feature("web"):
		var raw = JavaScriptBridge.eval("JSON.stringify({width:innerWidth,height:innerHeight,safe_left:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-left'))||0,safe_right:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-right'))||0,safe_top:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top'))||0,safe_bottom:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom'))||0})")
		var parsed = JSON.parse_string(str(raw))
		if parsed is Dictionary:
			info = parsed
	return info
