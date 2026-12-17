shader_type canvas_item;

// Procedural Guard stance, Boss Telegraph aura, and Counter flash shader.
// Driven solely by host presentation clock (phase_time) so host pause freezes shader motion.
uniform float guard_strength : hint_range(0.0, 1.0) = 0.0;
uniform float telegraph_strength : hint_range(0.0, 1.0) = 0.0;
uniform float counter_flash : hint_range(0.0, 1.0) = 0.0;
uniform float phase_time = 0.0;
uniform float reduced_effects : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	vec4 tex = texture(TEXTURE, UV);
	vec4 base = tex * COLOR;
	if (base.a < 0.01) {
		COLOR = base;
	} else {
		vec3 rgb = base.rgb;
		float motion = 1.0 - reduced_effects;

		// Silhouette edge detection for crisp anime rim-lighting without extra sprite sheets.
		vec2 px = TEXTURE_PIXEL_SIZE * 2.5;
		float min_neighbor = min(
			min(texture(TEXTURE, UV + vec2(px.x, 0.0)).a, texture(TEXTURE, UV - vec2(px.x, 0.0)).a),
			min(texture(TEXTURE, UV + vec2(0.0, px.y)).a, texture(TEXTURE, UV - vec2(0.0, px.y)).a)
		);
		float edge = clamp((tex.a - min_neighbor) * 1.4, 0.0, 1.0);

		if (guard_strength > 0.001) {
			float pulse = 0.85 + 0.15 * sin(phase_time * 5.0) * motion;
			float sheen = smoothstep(0.65, 0.98, sin((UV.x * 16.0 - UV.y * 12.0) + phase_time * 3.5)) * motion;
			vec3 shield_tint = vec3(0.32, 0.80, 1.0);
			vec3 shield_rim = vec3(0.66, 0.95, 1.0);
			rgb = mix(rgb, mix(rgb, shield_tint, 0.28), guard_strength);
			rgb += shield_tint * (0.14 * sheen * guard_strength);
			rgb = mix(rgb, shield_rim, clamp(edge * 0.82 * pulse * guard_strength, 0.0, 0.9));
		}

		if (telegraph_strength > 0.001) {
			float heartbeat = 0.65 + 0.35 * (0.5 + 0.5 * sin(phase_time * 8.5)) * motion;
			vec3 crimson = vec3(1.0, 0.16, 0.18);
			vec3 hot_rim = vec3(1.0, 0.42, 0.22);
			rgb = mix(rgb, mix(rgb, crimson, 0.34 * heartbeat), telegraph_strength);
			rgb = mix(rgb, hot_rim, clamp(edge * 0.90 * heartbeat * telegraph_strength, 0.0, 0.95));
		}

		if (counter_flash > 0.001) {
			vec3 gold_flash = vec3(1.0, 0.95, 0.68);
			rgb = mix(rgb, gold_flash, clamp(counter_flash * (0.55 + 0.45 * edge), 0.0, 0.95));
		}

		COLOR = vec4(rgb, base.a);
	}
}
