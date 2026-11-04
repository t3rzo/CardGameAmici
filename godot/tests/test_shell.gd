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
	var battle = shell.battle
	if battle.action_buttons.attack.get_global_rect().end.y > tree.root.size.y:
		failures.append("Landscape action controls must remain inside the viewport")
	if battle.encounter.get("card", {}).get("name") != "Ugo e Cesarini":
		failures.append("Player identity is not the source card")
	if battle.encounter.get("enemy", {}).get("name") != "Matteo Iazzetta":
		failures.append("Enemy identity is not the source enemy")
	if battle.fighters.size() != 2:
		failures.append("One fighter slot per side, including a duo card")
	for side in ["player","enemy"]:
		if battle._panels[side].photo.texture == null:
			failures.append("Every portrait must decode successfully")
	battle.layout_for_size(Vector2(390, 844))
	if not battle.rotate_prompt.visible:
		failures.append("Portrait must show a rotate prompt")
	battle.layout_for_size(Vector2(844, 390))
	if battle.rotate_prompt.visible:
		failures.append("Landscape must dismiss the rotate prompt")
	if battle.require_media("res://missing-video.ogv"):
		failures.append("Missing media must fail visibly")
	if battle.media_state != "error" or not battle.action_buttons.attack.disabled:
		failures.append("Missing media must disable combat and allow retry")
	battle.retry_media()
	if battle.media_state != "ready":
		failures.append("Retry must recover the real media asset")
	shell.queue_free()
	await tree.process_frame
	return failures
