extends RefCounted
## Each body owns its pose/contact and movement profile. Game rules stay on host.
const PROFILES := {
	"mario":{"bounds":[-64.0,59.5],"contact":11,"hand":[-62.5,-100.0],"color":"a9c6de"},
	"matteo":{"bounds":[-64.0,64.0],"contact":11,"hand":[-60.0,-100.0],"color":"b8a58a"}
}

static func apply_to(metadata: Dictionary) -> void:
	var source: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/illustrated-cast/manifest.json"))
	var matteo: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/illustrated-cast/matteo.json"))
	source.fighters.merge(matteo.fighters)
	for member in source.fighters:
		if not PROFILES.has(member): continue
		var settings: Dictionary = PROFILES[member]
		var profile: Dictionary = source.fighters[member].duplicate(true)
		profile.base_height = 128
		profile.texture_scale = 0.5
		profile.smooth = true
		profile.layout_bounds = settings.bounds
		var attack: Dictionary = profile.animations.attack
		attack.contact_frame = attack.get("contact_frame",settings.contact)
		attack.hand = attack.get("hand",settings.hand)
		attack.reach = absf(attack.hand[0])
		profile.locomotion = {"mode":"burst","color":settings.color}
		profile.animations.idle.fps = 10
		profile.animations.skill.fps = 10
		profile.idle_cycle = ["idle","skill"]
		metadata.fighters[member] = profile
	if FileAccess.file_exists("res://assets/illustrated-cast/dummy.json"):
		var dummy: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/illustrated-cast/dummy.json"))
		if dummy.get("fighters") is Dictionary and dummy.fighters.has("dummy"):
			metadata.fighters["dummy"] = dummy.fighters["dummy"].duplicate(true)
