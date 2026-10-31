extends RefCounted
## Direct rule port of lib/game/ugo-cesarini-passives.ts; no scene/timer dependency.

const DICE := [[-10, -5, 0], [10, 5, 10], [-20, -15, 0], [20, 15, 15], [-40, -25, 0], [40, 25, 20]]

func _bounded(value: float) -> float:
	return clampf(value, 0, 100)

func _random(rng: Callable) -> float:
	return clampf(float(rng.call()), 0, 1.0 - 2.220446049250313e-16)

func _active(until: float, state: Dictionary) -> bool:
	return until > 0 and state.turn <= until

func is_ugo_domain(state: Dictionary) -> bool:
	return _active(state.domain_until, state)

func is_ugo_jackpot(state: Dictionary) -> bool:
	return _active(state.jackpot_until, state)

func is_ugo_pair(state: Dictionary) -> bool:
	return _active(state.pair_until, state)

func is_ugo_rest(state: Dictionary) -> bool:
	return _active(state.rest_until, state)

func ugo_phase(state: Dictionary) -> String:
	if is_ugo_jackpot(state): return "jackpot"
	if is_ugo_domain(state): return "domain"
	if is_ugo_rest(state): return "rest"
	return "normal"

func ugo_turns(state: Dictionary) -> float:
	var end: float = state.jackpot_until if is_ugo_jackpot(state) else state.domain_until if is_ugo_domain(state) else state.rest_until if is_ugo_rest(state) else state.pair_until if is_ugo_pair(state) else 0
	return maxf(0, end - state.turn + 1) if end else 0.0

func create_ugo_passives(name: String) -> Variant:
	if name != "Ugo e Cesarini": return null
	return {"turn": 0, "luck": 0, "attack_bonus": 0, "charge": 0, "negatives": 0, "failed_slots": 0, "domain_until": 0, "pair_until": 0, "jackpot_until": 0, "rest_until": 0, "death_at": 0, "used": false, "curse": false, "acted": false, "die": null}

func _heal(hp: float, maximum: float, fraction: float) -> float:
	return minf(maximum, hp + floorf(maximum * fraction))

func ugo_stats(base: Dictionary, state: Variant) -> Dictionary:
	if state == null: return base
	var domain: bool = is_ugo_domain(state)
	var pair: bool = is_ugo_pair(state)
	var jackpot: bool = is_ugo_jackpot(state)
	var atk: float = state.attack_bonus + (15 if domain else 0) + (20 if pair else 0) + (80 if jackpot else 0)
	var defense: float = (20 if domain else 0) + (20 if pair else 0) + (40 if jackpot else 0) - (15 if state.curse else 0)
	var result := base.duplicate(true)
	var die: Dictionary = state.die if state.die != null else {}
	result.attack = base.attack * (1 + atk / 100.0) * (1 + float(die.get("attack", 0)) / 100.0)
	result.defense = base.defense * (1 + defense / 100.0) * (1 + float(die.get("defense", 0)) / 100.0)
	return result

func ugo_crit_chance(base: float, state: Variant) -> float:
	return minf(1, base + (0.1 if state != null and is_ugo_jackpot(state) else 0.0))

func slot_probabilities(luck: float) -> Dictionary:
	var value := _bounded(luck)
	return {"jackpot": (1 + 0.49 * value) / 100.0, "pair": (27 + 0.23 * value) / 100.0, "miss": (72 - 0.72 * value) / 100.0}

func _other_digit(rng: Callable, excluded: Array) -> int:
	var digit := int(floorf(_random(rng) * (10 - excluded.size())))
	var ordered := excluded.duplicate()
	ordered.sort()
	for value in ordered:
		if digit >= value: digit += 1
	return digit

func _draw_slot(luck: float, rng: Callable) -> Dictionary:
	var probability := slot_probabilities(luck)
	var roll := _random(rng)
	var a := int(floorf(_random(rng) * 10))
	if roll < probability.jackpot: return {"kind": "jackpot", "reels": [a, a, a]}
	var b := _other_digit(rng, [a])
	if roll < probability.jackpot + probability.pair:
		var position := int(floorf(_random(rng) * 3))
		return {"kind": "pair", "reels": [b, a, a] if position == 0 else [a, b, a] if position == 1 else [a, a, b]}
	return {"kind": "miss", "reels": [a, b, _other_digit(rng, [a, b])]}

func begin_ugo_turn(state: Dictionary, hp: float, maximum: float, enemy_hp: float, rng: Callable) -> Dictionary:
	if hp <= 0 or enemy_hp <= 0:
		return {"state": state, "player_hp": hp, "healed": 0, "slot": null, "lethal": false}
	var s := state.duplicate(true)
	s.turn += 1
	s.die = null
	s.acted = false
	if s.death_at > 0 and s.turn >= s.death_at:
		return {"state": s, "player_hp": 0, "healed": 0, "slot": null, "lethal": true}
	if s.pair_until and s.turn > s.pair_until: s.pair_until = 0
	if s.rest_until and s.turn > s.rest_until: s.rest_until = 0
	if s.jackpot_until and s.turn > s.jackpot_until:
		s.jackpot_until = 0
		s.rest_until = s.turn
		s.charge = 0
	var slot: Variant = null
	var player_hp := hp
	if s.domain_until and s.turn > s.domain_until:
		s.domain_until = 0
		slot = _draw_slot(s.luck, rng)
		s.charge = 0
		if slot.kind == "miss":
			s.luck = _bounded(s.luck - 20)
			s.failed_slots += 1
		elif slot.kind == "pair":
			s.luck = _bounded(s.luck + 15)
			s.pair_until = s.turn + 1
			player_hp = _heal(hp, maximum, 0.3)
		else:
			s.jackpot_until = s.turn + 1
			player_hp = _heal(hp, maximum, 0.8)
	return {"state": s, "player_hp": player_hp, "healed": player_hp - hp, "slot": slot, "lethal": false}

func roll_ugo_die(state: Dictionary, hp: float, maximum: float, rng: Callable) -> Dictionary:
	if state.die != null:
		return {"state": state, "player_hp": hp, "healed": 0, "opened": false, "failed_opening": false, "rolled": false}
	var r := _random(rng)
	var p: float = 0.5 + state.luck / 200.0 if is_ugo_jackpot(state) else 0.5
	var face: int
	if is_ugo_jackpot(state):
		face = 2 * (mini(2, int(floorf((r / p) * 3))) + 1) if r < p else 2 * mini(2, int(floorf(((r - p) / (1 - p)) * 3))) + 1
	else:
		face = int(floorf(r * 6)) + 1
	var s := state.duplicate(true)
	var positive := face % 2 == 0
	var opened := false
	var failed_opening := false
	var player_hp := hp
	if not positive:
		s.negatives += 1
	elif not is_ugo_domain(s) and not is_ugo_jackpot(s) and not is_ugo_rest(s):
		s.charge += 1
		if s.charge >= 2:
			s.charge = 0
			if _random(rng) < 0.5:
				s.domain_until = s.turn + 1
				opened = true
				player_hp = _heal(hp, maximum, 0.2)
			else:
				failed_opening = true
	var row: Array = DICE[face - 1]
	var multiplier := 2 if positive and is_ugo_domain(s) else 1
	s.die = {"face": face, "attack": row[0] * multiplier, "defense": row[1] * multiplier, "luck_gain": row[2] * multiplier, "positive": positive}
	s.luck = _bounded(s.luck + s.die.luck_gain)
	return {"state": s, "player_hp": player_hp, "healed": player_hp - hp, "opened": opened, "failed_opening": failed_opening, "rolled": true}

func mark_ugo_action(state: Dictionary) -> Dictionary:
	if state.acted: return state
	var s := state.duplicate(true)
	s.acted = true
	return s

func record_ugo_hit(state: Dictionary, critical: bool, hp: float, maximum: float, enemy_hp: float) -> Dictionary:
	if hp <= 0: return {"state": state, "player_hp": hp, "healed": 0, "attack_gain": 0, "luck_gain": 0}
	var jackpot := is_ugo_jackpot(state)
	var attack_gain := 12 if jackpot else 3
	var requested := (24 if critical else 6) if jackpot else (6 if critical else 3)
	var luck := _bounded(state.luck + requested)
	var player_hp := _heal(hp, maximum, 0.1 if jackpot else 0.05) if critical and enemy_hp > 0 else hp
	var s := state.duplicate(true)
	s.attack_bonus += attack_gain
	s.luck = luck
	return {"state": s, "player_hp": player_hp, "healed": player_hp - hp, "attack_gain": attack_gain, "luck_gain": luck - state.luck}

func recover_ugo_damage(state: Dictionary, before: float, after: float, maximum: float, enemy_hp: float, source: String) -> Dictionary:
	var healed := 0.0
	if is_ugo_jackpot(state) and source != "self" and after > 0 and enemy_hp > 0:
		healed = minf(maxf(0, maximum - after), floorf(maxf(0, before - after) * 0.9))
	return {"player_hp": after + healed, "healed": healed}

func can_use_ultima(state: Dictionary) -> bool:
	return not state.used and not state.acted and state.luck >= 60 and state.negatives >= 2 and state.failed_slots >= 1

func use_ultima(state: Dictionary, hp: float, maximum: float, rng: Callable) -> Dictionary:
	if not can_use_ultima(state):
		return {"state": state, "player_hp": hp, "activated": false, "heads": false, "cost": 0, "healed": 0, "lethal": false}
	var s := state.duplicate(true)
	s.used = true
	s.charge = 0
	var heads := _random(rng) < 0.5
	if not heads:
		s.luck = _bounded(s.luck - 40)
		s.curse = true
		return {"state": s, "player_hp": hp, "activated": true, "heads": false, "cost": 0, "healed": 0, "lethal": false}
	for key in ["domain_until", "pair_until", "jackpot_until", "rest_until", "death_at"]:
		s[key] = 0
	var cost := floorf(maximum * 0.4)
	var paid := maxf(0, hp - cost)
	if paid <= 0:
		return {"state": s, "player_hp": 0, "activated": true, "heads": true, "cost": cost, "healed": 0, "lethal": true}
	s.jackpot_until = s.turn + 1
	s.death_at = s.turn + 2
	var player_hp := _heal(paid, maximum, 0.8)
	return {"state": s, "player_hp": player_hp, "activated": true, "heads": true, "cost": cost, "healed": player_hp - paid, "lethal": false}
