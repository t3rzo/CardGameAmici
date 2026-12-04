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
	var fighter = load("res://battle/fighter.tscn").instantiate()
	root.add_child(fighter)
	await process_frame
	var info: Dictionary = manifest.fighters.michele_base.duplicate(true)
	info["texture_filter"] = "linear"
	info["powered_material"] = true
	info["contact_reach"] = 134.0
	fighter.configure(info)
	check(fighter.has_method("attack_reach"),"Each body must expose its configured reach for planted contact")
	if fighter.has_method("attack_reach"): check(is_equal_approx(fighter.attack_reach(),134.0),"Illustrated arm reach must use the new source coordinate scale")
	check(fighter.sprite.texture_filter == CanvasItem.TEXTURE_FILTER_LINEAR,"Original illustrated body needs linear filtering")
	check(fighter.sprite.material is ShaderMaterial,"Powered state needs its own material on the same animated body")
	fighter.configure(manifest.fighters.ugo)
	if fighter.has_method("attack_reach"): check(is_equal_approx(fighter.attack_reach(),70.0),"Legacy reach must remain unchanged")
	check(fighter.sprite.texture_filter == CanvasItem.TEXTURE_FILTER_NEAREST,"Existing pixel cast must keep nearest sampling")
	check(fighter.sprite.material == null,"Changing fighter must clear the previous powered material")
	fighter.queue_free()
	await process_frame
	print("ORIGINAL_FIGHTER "+("FAIL" if failed else "PASS"))
	quit(1 if failed else 0)
