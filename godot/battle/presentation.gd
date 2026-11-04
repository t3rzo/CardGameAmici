extends Node
## Frame-driven presentation only: no timers, RNG or combat mutations.

signal event_started(event: Dictionary)
signal playback_progress(event: Dictionary, elapsed_ms: float)
signal sequence_finished

var playing := false
var hidden := false
var active_time_ms := 0.0
var event_elapsed_ms := 0.0
var playback_speed := 1.0
var current_event: Dictionary = {}
var _events: Array[Dictionary] = []
var _index := 0
var _generation := 0
var _reduced := false

func _process(delta: float) -> void:
	# A background/resume stall must not fast-forward a cinematic.
	advance(minf(delta, 0.1))

func set_hidden(value: bool) -> void:
	hidden = value

func cancel() -> void:
	_generation += 1
	playing = false
	_events.clear()
	current_event = {}
	event_elapsed_ms = 0

func play_events(events: Array[Dictionary], reduced_effects: bool) -> void:
	cancel()
	_reduced = reduced_effects
	_events = events.duplicate(true)
	_index = 0
	playing = not _events.is_empty()
	if not playing:
		sequence_finished.emit()
		return
	var token := _generation
	current_event = _events[0]
	event_started.emit(current_event)
	if token == _generation: advance(0)

func _duration() -> float:
	return float(current_event.duration_ms) * (0.35 if _reduced else 1.0)

func advance(seconds: float) -> void:
	if hidden: return
	var remaining := maxf(0, seconds) * 1000.0 * clampf(playback_speed, 0.25, 4.0)
	active_time_ms += remaining
	var token := _generation
	while playing and token == _generation:
		var duration := _duration()
		var step := minf(remaining, maxf(0, duration - event_elapsed_ms))
		event_elapsed_ms += step
		remaining -= step
		var elapsed := event_elapsed_ms / duration * float(current_event.duration_ms) if duration > 0 else 0.0
		playback_progress.emit(current_event, elapsed)
		if token != _generation: return
		if event_elapsed_ms + 0.000001 < duration: break
		_index += 1
		event_elapsed_ms = 0
		if _index >= _events.size():
			playing = false
			current_event = {}
			sequence_finished.emit()
			return
		current_event = _events[_index]
		event_started.emit(current_event)
		if token != _generation: return
