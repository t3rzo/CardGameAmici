extends RefCounted
## Each body owns its pose/contact and movement profile. Game rules stay on host.
const PROFILES := {
	"mario":{"manifest":"res://assets/illustrated-cast/manifest.json","bounds":[-64.0,59.5],"contact":11,"hand":[-62.5,-100.0],"color":"a9c6de"},
	"matteo":{"manifest":"res://assets/illustrated-cast/matteo.json","bounds":[-64.0,64.0],"contact":11,"hand":[-60.0,-100.0],"color":"b8a58a"}
}
const DUMMY_MANIFEST := "res://assets/illustrated-cast/dummy.json"

static func apply_member(metadata: Dictionary, member: String) -> bool:
	if member == "dummy":
		if not FileAccess.file_exists(DUMMY_MANIFEST): return false
		var dummy = JSON.parse_string(FileAccess.get_file_as_string(DUMMY_MANIFEST))
		if not dummy is Dictionary or not dummy.get("fighters") is Dictionary or not dummy.fighters.has("dummy"):
			return false
		metadata.fighters["dummy"] = dummy.fighters["dummy"].duplicate(true)
		return true
	if not PROFILES.has(member): return false
	var settings: Dictionary = PROFILES[member]
	if not FileAccess.file_exists(settings.manifest): return false
	var source = JSON.parse_string(FileAccess.get_file_as_string(settings.manifest))
	if not source is Dictionary or not source.get("fighters") is Dictionary or not source.fighters.has(member):
		return false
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
	return true

static func apply_to(metadata: Dictionary) -> void:
	for member in ["mario","matteo","dummy"]:
		apply_member(metadata, member)
