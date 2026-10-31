extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	tree.root.size = Vector2i(1280, 720)
	var script = load("res://main.gd")
	if script == null:
		failures.append("Battle shell must load the synthetic encounter")
		return failures
	var shell = script.new()
	tree.root.add_child(shell)
	await tree.process_frame
	await tree.process_frame
	if shell.attack.get_global_rect().end.y > tree.root.size.y:
		failures.append("Landscape controls outside viewport: end=%s viewport=%s minimum=%s" % [shell.attack.get_global_rect().end, tree.root.size, shell._layout.get_combined_minimum_size()])
	if shell.encounter.get("card", {}).get("name") != "Ugo e Cesarini":
		failures.append("Player identity is not the source card")
	if shell.encounter.get("enemy", {}).get("name") != "Matteo Iazzetta":
		failures.append("Enemy identity is not the source enemy")
	if shell.fighter_slots.get_child_count() != 2:
		failures.append("One fighter slot per side, including a duo card")
	var portraits = shell.find_children("*", "TextureRect", true, false)
	if portraits.size() != 2:
		failures.append("Both portrait views must exist")
	for portrait in portraits:
		if portrait.texture == null:
			failures.append("Every portrait must decode successfully")
	shell.layout_for_size(Vector2(390, 844))
	if not shell.rotate_prompt.visible:
		failures.append("Portrait must show a rotate prompt")
	shell.layout_for_size(Vector2(844, 390))
	if shell.rotate_prompt.visible:
		failures.append("Landscape must dismiss the rotate prompt")
	if shell.load_media("res://missing-video.ogv"):
		failures.append("Missing media must fail visibly")
	if shell.state != "error" or not shell.attack.disabled:
		failures.append("Missing media must disable combat and allow retry")
	shell.retry_media()
	if shell.state != "ready":
		failures.append("Retry must recover the real media asset")
	shell.queue_free()
	await tree.process_frame
	return failures
