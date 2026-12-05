extends RefCounted
## Presentation clock for the review scene. No combat rules or RNG.
var elapsed := 0.0
var duration := 2.4
var paused := false
var speed := 1.0
var action := "idle"
var actor := "ugo"

func begin(next_action: String, next_actor: String) -> void:
	action = next_action
	actor = next_actor
	elapsed = 0.0
	duration = 2.4 if action == "attack" else (3.0 if action == "domain" else 2.0)

func advance(seconds: float) -> void:
	if not paused: elapsed += minf(maxf(seconds, 0), 0.1) * speed

func pose() -> Dictionary:
	var result := {"action":action,"travel":0.0,"progress":clampf(elapsed/duration,0,1),"effect":"","impact":0.0,"returning":false}
	if action == "idle":
		result.progress = fposmod(elapsed/2.0,1)
		return result
	if action == "attack":
		if elapsed >= duration:
			result.action = "idle"
			return result
		if elapsed < 0.68:
			result.action = "run"
			result.travel = smoothstep(0,0.68,elapsed)
		elif elapsed < 1.70:
			result.action = "attack"
			result.travel = 1.0
			# Each generated strike has a different contact drawing and wind-up.
			var contact_frame := 18.0/23.0 if actor == "ugo" else 6.0/23.0
			if elapsed < 1.06:
				result.progress = clampf((elapsed-0.68)/0.38,0,1)*contact_frame
			elif elapsed < 1.14:
				result.progress = contact_frame
			else:
				result.progress = contact_frame+clampf((elapsed-1.14)/0.56,0,1)*(1-contact_frame)
			result.effect = "golden_burst" if actor == "ugo" else "cyan_pressure"
			result.impact = maxf(0,1-absf(elapsed-1.08)/0.20)
		else:
			result.action = "run"
			result.travel = 1-smoothstep(1.70,duration,elapsed)
			result.returning = true
		return result
	if action == "domain" and elapsed < duration:
		result.effect = "fortune_ring" if actor == "ugo" else "cyan_seal"
		result.impact = sin(clampf(elapsed/duration,0,1)*PI)
	elif action in ["success","failure"] and elapsed < duration:
		result.effect = "fortune_ring" if action == "success" else "cyan_seal"
		result.impact = sin(clampf(elapsed/duration,0,1)*PI)
	elif elapsed >= duration and action != "defeat":
		result.action = "idle"
	return result
