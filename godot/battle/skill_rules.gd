extends RefCounted

const Ugo = preload("res://battle/ugo_rules.gd")
var _ugo := Ugo.new()

func calc_damage(attack: float, defense: float, rng: Callable, guaranteed: bool = false, chance: float = 0.1) -> Dictionary:
	var damage := attack - defense * 0.6
	# Source consumes this draw even when the following guaranteed flag is true.
	var critical: bool = float(rng.call()) < clampf(chance, 0, 1) or guaranteed
	if critical: damage *= 1.5
	return {"damage": maxf(3, floorf(damage)), "critical": critical}

func direct_attack(state: Dictionary, multiplier: float, rng: Callable) -> Dictionary:
	var s := state.duplicate(true)
	var stats: Dictionary = _ugo.ugo_stats(s.player_stats, s.ugo)
	var hit := calc_damage(stats.attack, s.enemy_stats.defense, rng, s.guaranteed_crit, _ugo.ugo_crit_chance(s.player_stats.crit_chance, s.ugo))
	var damage := floorf(hit.damage * multiplier)
	s.enemy_hp -= damage
	s.guaranteed_crit = false
	var gain: Dictionary = _ugo.record_ugo_hit(s.ugo, hit.critical, s.player_hp, s.max_player_hp, s.enemy_hp)
	s.ugo = gain.state
	s.player_hp = gain.player_hp
	return {"state": s, "events": [{"kind": "hit", "payload": {"side": "enemy", "damage": damage, "critical": hit.critical, "healed": gain.healed, "attack_gain": gain.attack_gain, "luck_gain": gain.luck_gain}, "duration_ms": 250}]}

func apply(state: Dictionary, skill_key: String, rng: Callable) -> Dictionary:
	var s := state.duplicate(true)
	var skill: Dictionary = s.skill_defs[skill_key]
	if skill.has("multiplier"):
		return direct_attack(s, skill.multiplier, rng)
	if skill.has("heal_pct"):
		s.player_hp = minf(s.max_player_hp, s.player_hp + floorf(s.max_player_hp * skill.heal_pct))
	if skill.has("buff"):
		s.shield = {"defense_bonus": skill.buff.defense, "remaining_turns": skill.buff.duration}
	if skill.get("guaranteed_crit", false): s.guaranteed_crit = true
	if skill.get("double_attack", false): s.rapidity = "pending"
	if skill.has("reflect"): s.trap = skill.reflect
	return {"state": s, "events": [{"kind": "status", "payload": {"text": skill.nome}, "duration_ms": 350}]}
