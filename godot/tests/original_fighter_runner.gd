extends SceneTree
var failed := false

func check(value: bool, message: String) -> void:
	if not value:
		push_error(message)
		failed = true

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	preload("res://battle/illustrated_michele.gd").apply_to(manifest)
	var fighter = load("res://battle/fighter.tscn").instantiate()
	root.add_child(fighter)
	await process_frame
	fighter.configure(manifest.fighters.michele_ss3)
	check(is_equal_approx(fighter.strike_reach(),152.0),"Illustrated arm reach must use the new source coordinate scale")
	check(fighter.sprite.texture_filter == CanvasItem.TEXTURE_FILTER_LINEAR,"Original illustrated body needs linear filtering")
	check(fighter.sprite.material is ShaderMaterial,"Powered state needs its own material on the same animated body")
	fighter.configure(manifest.fighters.ugo)
	check(is_equal_approx(fighter.strike_reach(),70.0),"Legacy reach must remain unchanged")
	check(fighter.sprite.texture_filter == CanvasItem.TEXTURE_FILTER_NEAREST,"Existing pixel cast must keep nearest sampling")
	check(fighter.sprite.material == null,"Changing fighter must clear the previous powered material")
	fighter.queue_free()
	await process_frame
	print("ORIGINAL_FIGHTER "+("FAIL" if failed else "PASS"))
	quit(1 if failed else 0)
