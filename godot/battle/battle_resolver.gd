extends RefCounted
## Only Ugo/Matteo prototype orchestration. Nothing reads/writes a salvataggio.

const Ugo = preload("res://battle/ugo_rules.gd")
const Skills = preload("res://battle/skill_rules.gd")
var _ugo := Ugo.new()
var _skills := Skills.new()

func _random_default() -> float:
	return randf()

func _snake(value: Variant) -> Variant:
	if value is Array:
		var result: Array = []
		for item in value: result.append(_snake(item))
		return result
	if value is Dictionary:
		var result: Dictionary = {}
		for key in value:
			result[str(key).to_snake_case()] = _snake(value[key])
		return result
	return value

func create(encounter: Dictionary, skill_keys: Array, rng: Callable = Callable()) -> Dictionary:
	var random := rng if rng.is_valid() else Callable(self, "_random_default")
	var state := {
		"player_hp": encounter.player_stats.health, "enemy_hp": encounter.enemy.stats.health,
		"max_player_hp": encounter.player_stats.health, "player_stats": _snake(encounter.player_stats), "enemy_stats": encounter.enemy.stats.duplicate(true),
		"ugo": _ugo.create_ugo_passives(encounter.card.name), "skill_keys": skill_keys.duplicate(), "skill_defs": _snake(encounter.skill_defs),
		"skill_index": 0, "cooldown": 0, "shield": null, "trap": null, "guaranteed_crit": false, "rapidity": null,
		"actions_remaining": 0, "phase": "player", "outcome": "", "event_id": 0,
	}
	var events: Array = []
	if state.player_stats.speed >= state.enemy_stats.speed: _begin(state, events, random)
	else: _enemy(state, events, random)
	return {"state": state, "events": events}

func _event(s: Dictionary, events: Array, kind: String, payload: Dictionary = {}, duration_ms: int = 0, view: Variant = null) -> void:
	s.event_id += 1
	events.append({"id": s.event_id, "kind": kind, "payload": payload.duplicate(true), "visible_state": (s if view == null else view).duplicate(true), "duration_ms": duration_ms})

func _finish(s: Dictionary, events: Array, outcome: String) -> void:
	s.phase = "finished"
	s.outcome = outcome
	s.actions_remaining = 0
	s.rapidity = null
	s.trap = null
	_event(s, events, "outcome", {"outcome": outcome}, 350)

func _begin(s: Dictionary, events: Array, rng: Callable) -> void:
	var before := s.duplicate(true)
	var turn: Dictionary = _ugo.begin_ugo_turn(s.ugo, s.player_hp, s.max_player_hp, s.enemy_hp, rng)
	s.ugo = turn.state
	s.player_hp = turn.player_hp
	if turn.lethal:
		_finish(s, events, "defeat")
		return
	if turn.slot != null:
		var hidden := s.duplicate(true)
		hidden.player_hp = before.player_hp
		hidden.ugo.luck = before.ugo.luck
		hidden.ugo.failed_slots = before.ugo.failed_slots
		hidden.ugo.jackpot_until = 0
		hidden.ugo.pair_until = before.ugo.pair_until if before.ugo.pair_until >= turn.state.turn else 0
		_event(s, events, "slot", {"reels": turn.slot.reels, "result": turn.slot.kind, "display_ms": 3000}, 2700, hidden)
		_event(s, events, "status", {"text": "JACKPOT" if turn.slot.kind == "jackpot" else "Coppia vincente" if turn.slot.kind == "pair" else "Slot senza corrispondenza"}, 300)
		if turn.slot.kind == "jackpot": _event(s, events, "jackpot", {"healed": turn.healed}, 2000)
	_event(s, events, "arena_phase", {"phase": _ugo.ugo_phase(s.ugo)})
	s.actions_remaining = 2 if s.rapidity == "pending" else 1
	s.rapidity = "active" if s.rapidity == "pending" else null
	s.phase = "player"
	_event(s, events, "action_ready")

func _enemy(s: Dictionary, events: Array, rng: Callable) -> void:
	s.phase = "enemy"
	_event(s, events, "attack", {"side": "enemy", "skill": "Attacco base"}, 300)
	var hp: float = s.player_hp
	var defense: float = _ugo.ugo_stats(s.player_stats, s.ugo).defense
	if s.shield != null and s.shield.remaining_turns > 0:
		defense *= 1 + s.shield.defense_bonus
	var hit: Dictionary = _skills.calc_damage(s.enemy_stats.attack, defense, rng)
	if s.shield != null:
		if s.shield.remaining_turns > 1: s.shield.remaining_turns -= 1
		else: s.shield = null
	var reflected := 0.0 if s.trap == null else floorf(hit.damage * s.trap)
	s.player_hp -= hit.damage
	s.enemy_hp -= reflected
	s.trap = null
	var outcome := "defeat" if s.player_hp <= 0 else "victory" if s.enemy_hp <= 0 else ""
	var healed := 0.0
	if outcome.is_empty():
		var regen: Dictionary = _ugo.recover_ugo_damage(s.ugo, hp, s.player_hp, s.max_player_hp, s.enemy_hp, "enemy")
		s.player_hp = regen.player_hp
		healed = regen.healed
	_event(s, events, "hit", {"side": "player", "damage": hit.damage, "critical": hit.critical, "reflected": reflected, "healed": healed}, 300)
	s.cooldown = maxf(0, s.cooldown - 1)
	if not outcome.is_empty(): _finish(s, events, outcome)
	else: _begin(s, events, rng)

func resolve(input: Dictionary, command: Dictionary, random: Callable) -> Dictionary:
	var rejected := {"accepted": false, "state": input.duplicate(true), "events": [], "rng_draws": 0}
	var kind: String = str(command.get("type", ""))
	if input.phase != "player" or input.player_hp <= 0 or input.enemy_hp <= 0 or not kind in ["attack", "skill", "ultima", "flee"]: return rejected
	var s := input.duplicate(true)
	var events: Array = []
	var key: String = s.skill_keys[int(s.skill_index)]
	var skill: Dictionary = s.skill_defs.get(key, {})
	if kind == "skill" and (s.cooldown > 0 or skill.is_empty()): return rejected
	if kind == "ultima" and not _ugo.can_use_ultima(s.ugo): return rejected
	var draws := [0]
	var rng := func() -> float:
		draws[0] += 1
		return float(random.call())
	if kind == "ultima":
		var before := s.duplicate(true)
		var result: Dictionary = _ugo.use_ultima(s.ugo, s.player_hp, s.max_player_hp, rng)
		before.ugo.used = true
		_event(s, events, "coin", {"heads": result.heads, "healed": result.healed}, 450, before)
		s.ugo = result.state
		s.player_hp = result.player_hp
		_event(s, events, "status", {"text": "Testa" if result.heads else "Croce"})
		_event(s, events, "arena_phase", {"phase": _ugo.ugo_phase(s.ugo)})
		if result.lethal: _finish(s, events, "defeat")
		else: _event(s, events, "action_ready")
	elif kind == "flee":
		s.ugo = _ugo.mark_ugo_action(s.ugo)
		s.actions_remaining = 0
		s.rapidity = null
		if rng.call() > 0.4: _finish(s, events, "fled")
		else:
			_event(s, events, "status", {"text": "Fuga fallita"}, 300)
			_enemy(s, events, rng)
	else:
		var offensive: bool = kind == "attack" or skill.has("multiplier")
		if offensive:
			var roll: Dictionary = _ugo.roll_ugo_die(s.ugo, s.player_hp, s.max_player_hp, rng)
			s.ugo = roll.state
			s.player_hp = roll.player_hp
			if roll.rolled:
				var payload: Dictionary = roll.state.die.duplicate(true)
				payload.display_ms = 1600
				payload.failed_opening = roll.failed_opening
				_event(s, events, "die", payload, 1600 if roll.opened else 0)
			if roll.opened:
				_event(s, events, "domain", {"healed": roll.healed}, 2500)
				_event(s, events, "arena_phase", {"phase": _ugo.ugo_phase(s.ugo)})
		s.ugo = _ugo.mark_ugo_action(s.ugo)
		_event(s, events, "attack", {"side": "player", "skill": "Attacco" if kind == "attack" else skill.nome}, 300)
		var result: Dictionary = _skills.direct_attack(s, 1, rng) if kind == "attack" else _skills.apply(s, key, rng)
		s = result.state
		for item in result.events:
			_event(s, events, item.kind, item.payload, item.duration_ms)
		if kind == "skill":
			s.cooldown = skill.cd
			s.skill_index = (int(s.skill_index) + 1) % s.skill_keys.size()
		else:
			s.cooldown = maxf(0, s.cooldown - 1)
		if s.enemy_hp <= 0:
			_finish(s, events, "victory")
		else:
			s.actions_remaining = maxf(0, s.actions_remaining - 1)
			if s.actions_remaining > 0:
				s.phase = "player"
				_event(s, events, "action_ready")
			else:
				if s.rapidity == "active": s.rapidity = null
				_enemy(s, events, rng)
	return {"accepted": true, "state": s, "events": events, "rng_draws": draws[0]}
