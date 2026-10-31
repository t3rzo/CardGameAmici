extends RefCounted

func _same(actual: Variant, expected: Variant) -> bool:
	if (actual is float or actual is int) and (expected is float or expected is int):
		return absf(float(actual) - float(expected)) <= 0.000000001
	if actual is Dictionary and expected is Dictionary:
		if actual.size() != expected.size(): return false
		for key in expected:
			if not actual.has(key) or not _same(actual[key], expected[key]): return false
		return true
	if actual is Array and expected is Array:
		if actual.size() != expected.size(): return false
		for index in actual.size():
			if not _same(actual[index], expected[index]): return false
		return true
	return actual == expected

func _difference(actual: Variant, expected: Variant, path: String = "result") -> String:
	if actual is Dictionary and expected is Dictionary:
		for key in expected:
			if not actual.has(key): return path + "." + str(key) + " missing"
			if not _same(actual[key], expected[key]): return _difference(actual[key], expected[key], path + "." + str(key))
	elif actual is Array and expected is Array and actual.size() == expected.size():
		for index in actual.size():
			if not _same(actual[index], expected[index]): return _difference(actual[index], expected[index], path + "." + str(index))
	return "%s: actual=%s expected=%s" % [path, str(actual).left(100), str(expected).left(100)]

func run(_tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var script = load("res://battle/ugo_rules.gd")
	if script == null:
		return ["Ugo's rule implementation is missing"]
	var rules = script.new()
	var battle_script = load("res://battle/battle_resolver.gd")
	if battle_script == null:
		return ["Battle action/turn implementation is missing"]
	var battle = battle_script.new()
	var fixture = JSON.parse_string(FileAccess.get_file_as_string("res://tests/fixtures/reference.json"))
	for vector in fixture.vectors:
		var draws := [0]
		var rng := func() -> float:
			var index: int = draws[0]
			draws[0] += 1
			return float(vector.random_values[index]) if index < vector.random_values.size() else 0.9
		var is_battle: bool = vector.target.begins_with("battle.")
		var method: String = vector.target.get_slice(".", 1)
		var args: Array = vector.args.duplicate(true)
		var before: Array = args.duplicate(true)
		if is_battle or method in ["begin_ugo_turn", "roll_ugo_die", "use_ultima"]:
			args.append(rng)
		var actual = battle.callv(method, args) if is_battle else rules.callv(method, args)
		if not _same(actual, vector.expected):
			failures.append("%s mismatch at %s" % [vector.id, _difference(actual, vector.expected)])
		if draws[0] != int(vector.expected_rng_draws):
			failures.append("%s changed RNG draw count" % vector.id)
		var plain_args: Array = args.slice(0, before.size())
		if not _same(plain_args, before):
			failures.append("%s mutated its input" % vector.id)
		if failures.size() >= 5: break
	print("Checked %s source-derived Ugo vectors" % fixture.vectors.size())
	return failures
