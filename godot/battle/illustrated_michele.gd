extends RefCounted

const BUNDLE := "res://assets/battle/michele-original/manifest.json"
const FORMS := {"base":"michele_base","powered":"michele_ss3"}
const EFFECTS := {"kamehameha":"fx-pulse","ki_blast":"fx-projectile","transformation_aura":"fx-aura"}

static func apply_to(metadata: Dictionary) -> void:
	var source: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(BUNDLE))
	for form in FORMS:
		var profile: Dictionary = source.fighters[form]
		profile.smooth = profile.texture_filter == "linear"
		profile.layout_bounds = [-128.0,152.0]
		profile.animations.attack.reach = profile.contact_reach
		profile.locomotion = {"mode":"burst","color":"a4d2ca"}
		profile.animations.advance = source.advance
		metadata.fighters[FORMS[form]] = profile
	for effect in EFFECTS:
		metadata.effects[effect] = source.effects[EFFECTS[effect]]
	metadata.michele_original = {"coordinate_scale":394.0/128.0}
