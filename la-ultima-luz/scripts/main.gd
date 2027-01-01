extends Node2D

const PLAYER_RADIUS := 14.0
const SPARK_RADIUS := 9.0
const ENEMY_RADIUS := 16.0
const GATE_RADIUS := 32.0
const PLAYER_SPEED := 230.0
const DASH_SPEED := 590.0
const DASH_DURATION := 0.16
const DASH_COOLDOWN := 2.2
const BEST_TIME_PATH := "user://la_ultima_luz.cfg"

var player := Vector2.ZERO
var player_velocity := Vector2.ZERO
var gate := Vector2.ZERO
var sparks: Array[Vector2] = []
var enemies: Array[Dictionary] = []
var collected := 0
var light := 100.0
var elapsed := 0.0
var state := "playing"
var message := ""
var message_timer := 0.0
var touch_direction := Vector2.ZERO
var camera_shake := 0.0
var particles: Array[Dictionary] = []
var pulse_time := 0.0
var stars: Array[Dictionary] = []
var dash_time := 0.0
var dash_cooldown := 0.0
var invulnerable_time := 0.0
var facing := Vector2.RIGHT
var best_time := 0.0
var paused_from_touch := false

@onready var font: Font = ThemeDB.fallback_font


func _ready() -> void:
	randomize()
	var save_file := ConfigFile.new()
	if save_file.load(BEST_TIME_PATH) == OK:
		best_time = float(save_file.get_value("game", "best_time", 0.0))
	reset_game()


func reset_game() -> void:
	var bounds := get_viewport_rect().size
	player = Vector2(bounds.x * 0.12, bounds.y * 0.5)
	gate = Vector2(bounds.x * 0.88, bounds.y * 0.5)
	collected = 0
	light = 100.0
	elapsed = 0.0
	pulse_time = 0.0
	dash_time = 0.0
	dash_cooldown = 0.0
	invulnerable_time = 0.0
	facing = Vector2.RIGHT
	state = "title"
	message = "Encuentra las seis luces"
	message_timer = 3.0
	camera_shake = 0.0
	sparks.clear()
	enemies.clear()
	particles.clear()
	stars.clear()

	for i in range(100):
		stars.append({
			"position": Vector2(randf_range(0.0, bounds.x), randf_range(0.0, bounds.y)),
			"phase": randf_range(0.0, TAU),
			"size": randf_range(0.5, 1.8),
		})

	var positions := [
		Vector2(bounds.x * 0.26, bounds.y * 0.25),
		Vector2(bounds.x * 0.38, bounds.y * 0.73),
		Vector2(bounds.x * 0.50, bounds.y * 0.31),
		Vector2(bounds.x * 0.62, bounds.y * 0.70),
		Vector2(bounds.x * 0.74, bounds.y * 0.26),
		Vector2(bounds.x * 0.82, bounds.y * 0.73),
	]
	for position in positions:
		sparks.append(position)

	enemies.append({"position": Vector2(bounds.x * 0.39, bounds.y * 0.48), "speed": 58.0, "phase": 0.0, "stun": 0.0})
	enemies.append({"position": Vector2(bounds.x * 0.59, bounds.y * 0.48), "speed": 64.0, "phase": 2.1, "stun": 0.0})
	enemies.append({"position": Vector2(bounds.x * 0.76, bounds.y * 0.52), "speed": 60.0, "phase": 4.2, "stun": 0.0})
	queue_redraw()


func _process(delta: float) -> void:
	pulse_time += delta

	if state == "title":
		if Input.is_action_just_pressed("ui_accept") or Input.is_action_just_pressed("dash") or Input.is_action_just_pressed("restart"):
			start_game()
		queue_redraw()
		return

	if state == "paused":
		if Input.is_action_just_pressed("pause"):
			state = "playing"
		elif Input.is_action_just_pressed("restart"):
			reset_game()
		queue_redraw()
		return

	if state != "playing":
		if Input.is_action_just_pressed("ui_accept") or Input.is_action_just_pressed("dash"):
			reset_game()
			start_game()
		elif Input.is_action_just_pressed("restart"):
			reset_game()
		queue_redraw()
		return

	if Input.is_action_just_pressed("pause"):
		state = "paused"
		queue_redraw()
		return

	elapsed += delta
	message_timer = maxf(message_timer - delta, 0.0)
	camera_shake = maxf(camera_shake - delta * 3.0, 0.0)
	dash_cooldown = maxf(dash_cooldown - delta, 0.0)
	dash_time = maxf(dash_time - delta, 0.0)
	invulnerable_time = maxf(invulnerable_time - delta, 0.0)

	var keyboard := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	var direction := keyboard
	if touch_direction.length_squared() > 0.0:
		direction = touch_direction
	if direction.length_squared() > 1.0:
		direction = direction.normalized()
	if direction.length_squared() > 0.01:
		facing = direction

	if (Input.is_action_just_pressed("dash") or Input.is_action_just_pressed("ui_accept")) and dash_cooldown <= 0.0:
		request_dash()

	var target_velocity := (facing if dash_time > 0.0 else direction) * (DASH_SPEED if dash_time > 0.0 else PLAYER_SPEED)
	player_velocity = player_velocity.move_toward(target_velocity, delta * (2400.0 if dash_time > 0.0 else 820.0))
	player += player_velocity * delta
	if dash_time > 0.0 and randf() < delta * 38.0:
		spawn_burst(player - facing * PLAYER_RADIUS, Color(0.22, 0.72, 1.0), 2)

	var bounds := get_viewport_rect().size
	player.x = clampf(player.x, 45.0, bounds.x - 45.0)
	player.y = clampf(player.y, 45.0, bounds.y - 45.0)

	light -= delta * 0.55

	for i in range(sparks.size() - 1, -1, -1):
		var distance := player.distance_to(sparks[i])
		if distance < PLAYER_RADIUS + SPARK_RADIUS:
			spawn_burst(sparks[i], Color(1.0, 0.90, 0.48), 18)
			sparks.remove_at(i)
			collected += 1
			light = minf(light + 18.0, 100.0)
			camera_shake = 0.7
			message = "Luz recuperada"
			message_timer = 1.8

	for enemy in enemies:
		var enemy_position: Vector2 = enemy["position"]
		enemy["phase"] = float(enemy["phase"]) + delta
		enemy["stun"] = maxf(float(enemy["stun"]) - delta, 0.0)
		var to_player := player - enemy_position
		var movement := Vector2.ZERO
		if float(enemy["stun"]) > 0.0:
			movement = Vector2.ZERO
		elif to_player.length() < 260.0:
			movement = to_player.normalized() * float(enemy["speed"])
		else:
			movement = Vector2(cos(float(enemy["phase"]) * 0.75), sin(float(enemy["phase"]) * 0.65)) * float(enemy["speed"]) * 0.45
		enemy_position += movement * delta
		enemy_position.x = clampf(enemy_position.x, 40.0, bounds.x - 40.0)
		enemy_position.y = clampf(enemy_position.y, 40.0, bounds.y - 40.0)
		enemy["position"] = enemy_position

		if player.distance_to(enemy_position) < PLAYER_RADIUS + ENEMY_RADIUS:
			if dash_time > 0.0:
				enemy["stun"] = 0.9
				enemy["position"] = enemy_position - facing * 35.0
				spawn_burst(enemy_position, Color(0.35, 0.86, 1.0), 10)
			elif invulnerable_time <= 0.0:
				light = maxf(light - 8.0, 0.0)
				camera_shake = 0.65
				var push := (player - enemy_position).normalized()
				player += push * 24.0
				player_velocity = push * 180.0
				invulnerable_time = 0.9
				spawn_burst(player, Color(1.0, 0.28, 0.48), 6)

	for i in range(particles.size() - 1, -1, -1):
		var particle: Dictionary = particles[i]
		particle["position"] = Vector2(particle["position"]) + Vector2(particle["velocity"]) * delta
		particle["velocity"] = Vector2(particle["velocity"]) * pow(0.15, delta)
		particle["life"] = float(particle["life"]) - delta
		particles[i] = particle
		if float(particle["life"]) <= 0.0:
			particles.remove_at(i)

	if light <= 0.0:
		light = 0.0
		state = "lost"
		message = "La oscuridad te encontró"

	if collected == 6 and player.distance_to(gate) < GATE_RADIUS:
		state = "won"
		message = "La luz volvió"
		if best_time <= 0.0 or elapsed < best_time:
			best_time = elapsed
			var save_file := ConfigFile.new()
			save_file.set_value("game", "best_time", best_time)
			var save_error := save_file.save(BEST_TIME_PATH)
			if save_error != OK:
				push_warning("No se pudo guardar el mejor tiempo: %s" % error_string(save_error))

	queue_redraw()


func start_game() -> void:
	state = "playing"
	elapsed = 0.0
	invulnerable_time = 2.0
	message = "Busca los fragmentos. Impulso: MAYÚS / ESPACIO"
	message_timer = 4.0


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		return

	if state == "title":
		if event is InputEventScreenTouch and event.pressed:
			start_game()
		elif event is InputEventMouseButton and event.pressed:
			start_game()
		return

	if state == "paused":
		if event is InputEventScreenTouch and event.pressed:
			state = "playing"
		elif event is InputEventMouseButton and event.pressed:
			state = "playing"
		queue_redraw()
		return

	if state != "playing":
		return

	var size := get_viewport_rect().size
	if event is InputEventScreenTouch:
		if event.pressed:
			if event.position.distance_to(dash_button_center(size)) < 58.0:
				request_dash()
			elif event.position.x > size.x - 86.0 and event.position.y < 84.0:
				state = "paused"
			else:
				update_touch_direction(event.position, size)
		else:
			touch_direction = Vector2.ZERO
	elif event is InputEventScreenDrag:
		if event.position.distance_to(dash_button_center(size)) < 58.0:
			touch_direction = Vector2.ZERO
		else:
			update_touch_direction(event.position, size)
	elif event is InputEventMouseButton and event.pressed:
		if event.position.distance_to(dash_button_center(size)) < 58.0:
			request_dash()
		elif event.position.x > size.x - 86.0 and event.position.y < 84.0:
			state = "paused"
		else:
			update_touch_direction(event.position, size)
	elif event is InputEventMouseButton and not event.pressed:
		touch_direction = Vector2.ZERO


func request_dash() -> void:
	if dash_cooldown <= 0.0:
		dash_time = DASH_DURATION
		dash_cooldown = DASH_COOLDOWN
		invulnerable_time = DASH_DURATION + 0.12
		player_velocity = facing * DASH_SPEED
		spawn_burst(player, Color(0.35, 0.86, 1.0), 14)
		camera_shake = 0.35


func spawn_burst(position: Vector2, color: Color, amount: int) -> void:
	for i in range(amount):
		var angle := randf_range(0.0, TAU)
		var speed := randf_range(35.0, 150.0)
		particles.append({
			"position": position,
			"velocity": Vector2(cos(angle), sin(angle)) * speed,
			"life": randf_range(0.45, 1.25),
			"max_life": 1.25,
			"size": randf_range(2.0, 5.5),
			"color": color,
		})


func update_touch_direction(position: Vector2, size: Vector2) -> void:
	var center := Vector2(130.0, size.y - 130.0)
	if position.distance_to(center) > 130.0:
		touch_direction = Vector2.ZERO
		return
	var direction := position - center
	if direction.length() < 18.0:
		touch_direction = Vector2.ZERO
	else:
		touch_direction = direction.normalized()


func _draw() -> void:
	var size := get_viewport_rect().size
	var shake_offset := Vector2.ZERO
	if camera_shake > 0.0:
		shake_offset = Vector2(
			randf_range(-4.0, 4.0) * camera_shake,
			randf_range(-4.0, 4.0) * camera_shake
		)

	draw_rect(Rect2(Vector2.ZERO, size), Color(0.018, 0.025, 0.065))

	for star in stars:
		var star_position: Vector2 = star["position"]
		var alpha := 0.25 + (sin(pulse_time * 1.2 + float(star["phase"])) + 1.0) * 0.18
		draw_circle(star_position, float(star["size"]), Color(0.70, 0.86, 1.0, alpha))

	for x in range(0, int(size.x), 80):
		draw_line(Vector2(x, 0), Vector2(x, size.y), Color(0.09, 0.12, 0.22, 0.42), 1.0)
	for y in range(0, int(size.y), 80):
		draw_line(Vector2(0, y), Vector2(size.x, y), Color(0.09, 0.12, 0.22, 0.42), 1.0)

	draw_circle(player + shake_offset, 92.0 + sin(elapsed * 3.0) * 5.0, Color(0.18, 0.72, 1.0, 0.07))
	draw_circle(player + shake_offset, 55.0, Color(0.25, 0.82, 1.0, 0.12))

	for spark in sparks:
		var pulse := sin(elapsed * 5.0 + spark.x) * 4.0
		draw_circle(spark, 24.0 + pulse, Color(1.0, 0.88, 0.35, 0.10))
		draw_circle(spark, SPARK_RADIUS, Color(1.0, 0.92, 0.48))
		draw_circle(spark, 3.5, Color(1.0, 1.0, 0.90))

	draw_circle(gate, GATE_RADIUS + (8.0 if collected == 6 else 0.0), Color(0.20, 0.92, 0.80, 0.12))
	draw_circle(gate, GATE_RADIUS, Color(0.10, 0.58, 0.62, 0.35) if collected < 6 else Color(0.38, 1.0, 0.78, 0.72))
	draw_circle(gate, GATE_RADIUS - 10.0, Color(0.02, 0.16, 0.20) if collected < 6 else Color(0.10, 0.58, 0.52))

	for enemy in enemies:
		var enemy_position: Vector2 = enemy["position"] + shake_offset
		var phase: float = float(enemy["phase"])
		var stunned := float(enemy["stun"]) > 0.0
		draw_circle(enemy_position, 31.0, Color(0.28, 0.78, 1.0, 0.10) if stunned else Color(0.82, 0.12, 0.32, 0.08))
		draw_circle(enemy_position, ENEMY_RADIUS, Color(0.24, 0.68, 0.90) if stunned else Color(0.78, 0.12, 0.34))
		draw_circle(enemy_position + Vector2(cos(phase * 2.0) * 5.0, -5.0), 3.5, Color(1.0, 0.70, 0.76))
		draw_circle(enemy_position + Vector2(-cos(phase * 2.0) * 5.0, -5.0), 3.5, Color(1.0, 0.70, 0.76))

	var player_alpha := 0.45 if invulnerable_time > 0.0 and int(pulse_time * 18.0) % 2 == 0 else 1.0
	draw_circle(player + shake_offset, PLAYER_RADIUS + 8.0, Color(0.30, 0.82, 1.0, 0.15))
	draw_circle(player + shake_offset, PLAYER_RADIUS, Color(0.55, 0.92, 1.0, player_alpha))
	draw_circle(player + Vector2(0.0, 3.0) + shake_offset, 5.0, Color(0.95, 1.0, 1.0))

	for particle in particles:
		var life: float = float(particle["life"])
		var max_life: float = float(particle["max_life"])
		var alpha := clampf(life / max_life, 0.0, 1.0)
		var particle_color: Color = particle["color"]
		particle_color.a = alpha
		draw_circle(Vector2(particle["position"]), float(particle["size"]) * alpha, particle_color)

	draw_hud()
	draw_touch_controls()

	if state == "title":
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.015, 0.025, 0.075, 0.82))
		draw_circle(Vector2(size.x * 0.5, size.y * 0.30), 78.0 + sin(pulse_time * 2.0) * 8.0, Color(0.30, 0.82, 1.0, 0.12))
		draw_circle(Vector2(size.x * 0.5, size.y * 0.30), 46.0, Color(0.55, 0.92, 1.0, 0.22))
		draw_circle(Vector2(size.x * 0.5, size.y * 0.30), 18.0, Color(1.0, 0.96, 0.70))
		var title := "LA ÚLTIMA LUZ"
		var title_size := 54
		var title_width := title.length() * title_size * 0.58
		draw_string(font, Vector2((size.x - title_width) * 0.5, size.y * 0.46), title, HORIZONTAL_ALIGNMENT_LEFT, -1.0, title_size, Color(0.82, 0.96, 1.0))
		var subtitle := "Encuentra los seis fragmentos y alcanza el portal"
		var subtitle_width := subtitle.length() * 18.0 * 0.55
		draw_string(font, Vector2((size.x - subtitle_width) * 0.5, size.y * 0.53), subtitle, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 18, Color(0.82, 0.88, 1.0))
		var controls := "WASD / FLECHAS para moverte  ·  R o ESPACIO para comenzar"
		var controls_width := controls.length() * 15.0 * 0.55
		draw_string(font, Vector2((size.x - controls_width) * 0.5, size.y * 0.61), controls, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 15, Color(0.62, 0.86, 0.92))
		var touch_hint := "Móvil: arrastra desde abajo a la izquierda; toca IMPULSO a la derecha"
		var touch_width := touch_hint.length() * 14.0 * 0.55
		draw_string(font, Vector2((size.x - touch_width) * 0.5, size.y * 0.68), touch_hint, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14, Color(0.65, 0.76, 0.88))

	if state == "paused":
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.015, 0.025, 0.075, 0.80))
		draw_centered_text("PAUSA", size.y * 0.44, 48, Color(0.82, 0.96, 1.0))
		draw_centered_text("Pulsa ESC o P para continuar", size.y * 0.53, 18, Color(0.76, 0.88, 0.96))
		draw_centered_text("Pulsa R para volver al inicio", size.y * 0.59, 16, Color(0.62, 0.76, 0.88))

	if state == "won" or state == "lost":
		draw_rect(Rect2(Vector2.ZERO, size), Color(0.02, 0.03, 0.09, 0.78))
		var title := "LUZ RECUPERADA" if state == "won" else "LA ÚLTIMA LUZ SE APAGÓ"
		var title_size := 42
		draw_centered_text(title, size.y * 0.42, title_size, Color(0.74, 1.0, 0.94) if state == "won" else Color(1.0, 0.55, 0.70))
		if state == "won":
			draw_centered_text("Tiempo: %s" % format_time(elapsed), size.y * 0.49, 20, Color(0.90, 0.96, 1.0))
			if best_time > 0.0:
				draw_centered_text("Mejor tiempo: %s" % format_time(best_time), size.y * 0.54, 16, Color(1.0, 0.88, 0.50))
		draw_centered_text("Pulsa ESPACIO para jugar otra vez  ·  R para volver al inicio", size.y * 0.61, 16, Color(0.88, 0.92, 1.0))


func draw_centered_text(text: String, baseline: float, size: int, color: Color) -> void:
	var bounds := get_viewport_rect().size
	var text_width := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, size).x
	draw_string(font, Vector2((bounds.x - text_width) * 0.5, baseline), text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, size, color)


func format_time(seconds: float) -> String:
	var total_seconds := int(seconds)
	return "%02d:%02d" % [total_seconds / 60, total_seconds % 60]


func draw_hud() -> void:
	if state == "title":
		return
	var size := get_viewport_rect().size
	draw_rect(Rect2(24.0, 22.0, 300.0, 94.0), Color(0.035, 0.055, 0.12, 0.86))
	draw_rect(Rect2(24.0, 22.0, 300.0, 94.0), Color(0.20, 0.40, 0.60, 0.34), false, 1.0)
	draw_string(font, Vector2(42.0, 48.0), "RESERVA DE LUZ", HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14, Color(0.74, 0.88, 1.0))
	draw_rect(Rect2(42.0, 60.0, 220.0, 14.0), Color(0.08, 0.12, 0.23))
	var light_color := Color(0.45, 0.92, 1.0) if light > 35.0 else Color(1.0, 0.40, 0.50)
	draw_rect(Rect2(42.0, 60.0, 220.0 * light / 100.0, 14.0), light_color)
	draw_circle(Vector2(42.0 + 220.0 * light / 100.0, 67.0), 5.0, Color(0.88, 0.98, 1.0))
	draw_string(font, Vector2(42.0, 100.0), "FRAGMENTOS   %d / 6" % collected, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14, Color(1.0, 0.94, 0.66))

	var panel_x := size.x - 254.0
	draw_rect(Rect2(panel_x, 22.0, 230.0, 84.0), Color(0.035, 0.055, 0.12, 0.86))
	draw_rect(Rect2(panel_x, 22.0, 230.0, 84.0), Color(0.20, 0.40, 0.60, 0.34), false, 1.0)
	draw_string(font, Vector2(panel_x + 18.0, 49.0), "TIEMPO  %s" % format_time(elapsed), HORIZONTAL_ALIGNMENT_LEFT, -1.0, 17, Color(0.88, 0.94, 1.0))
	draw_string(font, Vector2(panel_x + 18.0, 72.0), "MEJOR   %s" % (format_time(best_time) if best_time > 0.0 else "--:--"), HORIZONTAL_ALIGNMENT_LEFT, -1.0, 12, Color(0.68, 0.80, 0.92))
	draw_string(font, Vector2(panel_x + 18.0, 96.0), "IMPULSO LISTO" if dash_cooldown <= 0.0 else "RECARGA  %.1fs" % dash_cooldown, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 12, Color(0.56, 0.90, 1.0))
	draw_string(font, Vector2(size.x - 82.0, 46.0), "II", HORIZONTAL_ALIGNMENT_LEFT, -1.0, 18, Color(0.75, 0.91, 1.0))
	draw_string(font, Vector2(size.x - 82.0, 68.0), "ESC / P", HORIZONTAL_ALIGNMENT_LEFT, -1.0, 9, Color(0.54, 0.70, 0.84))

	if message_timer > 0.0:
		var text_width := message.length() * 18.0 * 0.55
		draw_rect(Rect2((size.x - text_width - 32.0) * 0.5, 94.0, text_width + 32.0, 42.0), Color(0.04, 0.08, 0.18, 0.90))
		draw_string(font, Vector2((size.x - text_width) * 0.5, 122.0), message, HORIZONTAL_ALIGNMENT_LEFT, -1.0, 18, Color(1.0, 0.96, 0.72))


func draw_touch_controls() -> void:
	var size := get_viewport_rect().size
	var center := Vector2(130.0, size.y - 130.0)
	draw_circle(center, 92.0, Color(0.20, 0.28, 0.45, 0.18))
	draw_circle(center, 54.0, Color(0.28, 0.48, 0.68, 0.28))
	if touch_direction.length_squared() > 0.0:
		draw_circle(center + touch_direction * 38.0, 18.0, Color(0.65, 0.94, 1.0, 0.80))
	else:
		draw_circle(center, 18.0, Color(0.65, 0.94, 1.0, 0.50))
	var dash_center := dash_button_center(size)
	draw_circle(dash_center, 42.0, Color(0.12, 0.38, 0.56, 0.20))
	draw_arc(dash_center, 42.0, -PI * 0.5, -PI * 0.5 + TAU * (1.0 - dash_cooldown / DASH_COOLDOWN), 48, Color(0.36, 0.86, 1.0, 0.72), 3.0, true)
	draw_centered_button_text("IMPULSO", dash_center, 12, Color(0.80, 0.94, 1.0))


func dash_button_center(size: Vector2) -> Vector2:
	return Vector2(size.x - 100.0, size.y - 112.0)


func draw_centered_button_text(text: String, center: Vector2, size: int, color: Color) -> void:
	var text_width := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, size).x
	draw_string(font, center + Vector2(-text_width * 0.5, size * 0.35), text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, size, color)
