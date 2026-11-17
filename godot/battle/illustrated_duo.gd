extends RefCounted
## Adapt source pixels once to the existing 128px logical combat coordinates.
## This is one card profile with two bodies, never two combatants or HP pools.
static func apply_to(metadata: Dictionary) -> void:
	var source: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/illustrated-duo/manifest.json"))
	for member in ["ugo","cesarini"]:
		var profile: Dictionary = source.fighters[member].duplicate(true)
		profile.base_height = 128
		profile.texture_scale = 0.5
		profile.smooth = true
		profile.locomotion = {"mode":"burst","color":"f3c96f" if member == "ugo" else "86e4eb"}
		profile.layout_bounds = [-51.0,66.5] if member == "ugo" else [-62.5,60.0]
		profile.animations.attack.contact_frame = 18 if member == "ugo" else 6
		# Palm/fist coordinates measured in the fixed source frame, then normalized.
		profile.animations.attack.hand = [60.5,-100.0] if member == "ugo" else [49.5,-99.0]
		profile.animations.attack.reach = profile.animations.attack.hand[0]
		# Source stride was measured at256px; movement uses128px logical units.
		profile.animations.run.stride *= 0.5
		metadata.fighters[member] = profile
