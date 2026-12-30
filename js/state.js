/**
 * Central State Management & LocalStorage Persistence
 * Everything is dynamic: updates immediately sync to storage and notify listeners.
 */

const STORAGE_KEYS = {
  EXERCISES: "pulse_fit_exercises_v1",
  ROUTINES: "pulse_fit_routines_v1",
  LOGS: "pulse_fit_workout_logs_v1",
  ACTIVE_SESSION: "pulse_fit_active_session_v1",
  USER_SETTINGS: "pulse_fit_user_settings_v1",
  CUSTOM_EXERCISES: "pulse_fit_custom_exercises_v1"
};

class StateManager {
  constructor() {
    this.listeners = new Map();
    this.init();
  }

  init() {
    // 1. Load user settings
    this.settings = this.load(STORAGE_KEYS.USER_SETTINGS, {
      unit: "kg", // or 'lbs'
      sound: true,
      darkMode: true,
      userName: "Athlete",
      weightKg: 75,
      heightCm: 178,
      age: 26,
      gender: "male",
      activityLevel: "moderate",
      goal: "hypertrophy"
    });

    // 2. Load custom exercises and combine with default database
    this.customExercises = this.load(STORAGE_KEYS.CUSTOM_EXERCISES, []);
    this.exercises = [...DEFAULT_EXERCISES, ...this.customExercises];

    // 3. Load routines
    const savedRoutines = this.load(STORAGE_KEYS.ROUTINES, null);
    if (!savedRoutines || savedRoutines.length === 0) {
      this.routines = [...DEFAULT_ROUTINES];
      this.save(STORAGE_KEYS.ROUTINES, this.routines);
    } else {
      this.routines = savedRoutines;
    }

    // 4. Load workout logs
    const savedLogs = this.load(STORAGE_KEYS.LOGS, null);
    if (!savedLogs) {
      // Seed a few realistic recent workouts so the user sees live interactive charts & stats right away!
      const seeded = this.generateSampleLogs();
      this.logs = seeded;
      this.save(STORAGE_KEYS.LOGS, this.logs);
    } else {
      this.logs = savedLogs;
    }

    // 5. Active session state
    this.activeSession = this.load(STORAGE_KEYS.ACTIVE_SESSION, null);
  }

  generateSampleLogs() {
    const now = new Date();
    const d1 = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();
    const d2 = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const d3 = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();

    return [
      {
        id: "log_" + Date.now() + "_1",
        routineId: "routine_push_hypertrophy",
        title: "Push Day Hypertrophy",
        date: d1,
        durationSeconds: 2700, // 45 min
        caloriesBurned: 340,
        totalVolume: 5120, // kg
        exercises: [
          {
            exerciseId: "ex_bench_press",
            name: "Barbell Bench Press",
            sets: [
              { setNum: 1, reps: 10, weight: 60, completed: true },
              { setNum: 2, reps: 8, weight: 70, completed: true },
              { setNum: 3, reps: 6, weight: 80, completed: true }
            ]
          },
          {
            exerciseId: "ex_incline_db_press",
            name: "Incline Dumbbell Press",
            sets: [
              { setNum: 1, reps: 10, weight: 24, completed: true },
              { setNum: 2, reps: 10, weight: 24, completed: true },
              { setNum: 3, reps: 9, weight: 26, completed: true }
            ]
          },
          {
            exerciseId: "ex_lateral_raise",
            name: "Dumbbell Lateral Raise",
            sets: [
              { setNum: 1, reps: 15, weight: 10, completed: true },
              { setNum: 2, reps: 14, weight: 10, completed: true },
              { setNum: 3, reps: 12, weight: 10, completed: true }
            ]
          }
        ]
      },
      {
        id: "log_" + Date.now() + "_2",
        routineId: "routine_pull_strength",
        title: "Pull Day Strength & Width",
        date: d2,
        durationSeconds: 3120, // 52 min
        caloriesBurned: 390,
        totalVolume: 6480,
        exercises: [
          {
            exerciseId: "ex_barbell_deadlift",
            name: "Conventional Barbell Deadlift",
            sets: [
              { setNum: 1, reps: 8, weight: 100, completed: true },
              { setNum: 2, reps: 5, weight: 120, completed: true },
              { setNum: 3, reps: 5, weight: 130, completed: true }
            ]
          },
          {
            exerciseId: "ex_pullups",
            name: "Pull-Ups",
            sets: [
              { setNum: 1, reps: 10, weight: 0, completed: true },
              { setNum: 2, reps: 8, weight: 0, completed: true },
              { setNum: 3, reps: 8, weight: 0, completed: true }
            ]
          }
        ]
      },
      {
        id: "log_" + Date.now() + "_3",
        routineId: "routine_leg_day",
        title: "Leg Day Foundation",
        date: d3,
        durationSeconds: 3300, // 55 min
        caloriesBurned: 420,
        totalVolume: 7200,
        exercises: [
          {
            exerciseId: "ex_barbell_squat",
            name: "Barbell Back Squat",
            sets: [
              { setNum: 1, reps: 10, weight: 80, completed: true },
              { setNum: 2, reps: 8, weight: 95, completed: true },
              { setNum: 3, reps: 6, weight: 105, completed: true }
            ]
          }
        ]
      }
    ];
  }

  // --- CRUD: EXERCISES ---
  getExercises() {
    return this.exercises;
  }

  getExerciseById(id) {
    return this.exercises.find((e) => e.id === id);
  }

  addCustomExercise(exerciseData) {
    const newEx = {
      ...exerciseData,
      id: "cust_ex_" + Date.now(),
      isCustom: true
    };
    this.customExercises.push(newEx);
    this.save(STORAGE_KEYS.CUSTOM_EXERCISES, this.customExercises);
    this.exercises.push(newEx);
    this.emit("exercisesChanged", this.exercises);
    this.cloudUpsertCustomExercise(newEx);
    return newEx;
  }

  deleteCustomExercise(id) {
    this.customExercises = this.customExercises.filter((e) => e.id !== id);
    this.save(STORAGE_KEYS.CUSTOM_EXERCISES, this.customExercises);
    this.exercises = [...DEFAULT_EXERCISES, ...this.customExercises];
    this.emit("exercisesChanged", this.exercises);
    this.cloudDelete("custom_exercises", id);
  }

  // --- CRUD: ROUTINES ---
  getRoutines() {
    return this.routines;
  }

  getRoutineById(id) {
    return this.routines.find((r) => r.id === id);
  }

  saveRoutine(routineData) {
    let savedRoutine = routineData;
    if (routineData.id) {
      const idx = this.routines.findIndex((r) => r.id === routineData.id);
      if (idx !== -1) {
        savedRoutine = { ...this.routines[idx], ...routineData };
        this.routines[idx] = savedRoutine;
      } else {
        this.routines.push(savedRoutine);
      }
    } else {
      savedRoutine = {
        ...routineData,
        id: "routine_custom_" + Date.now(),
        isCustom: true
      };
      this.routines.push(savedRoutine);
    }
    this.save(STORAGE_KEYS.ROUTINES, this.routines);
    this.emit("routinesChanged", this.routines);
    this.cloudUpsertRoutine(savedRoutine);
  }

  deleteRoutine(id) {
    this.routines = this.routines.filter((r) => r.id !== id);
    this.save(STORAGE_KEYS.ROUTINES, this.routines);
    this.emit("routinesChanged", this.routines);
    this.cloudDelete("routines", id);
  }

  // --- WORKOUT LOGS ---
  getLogs() {
    return this.logs;
  }

  addLog(logEntry) {
    this.logs.unshift(logEntry);
    this.save(STORAGE_KEYS.LOGS, this.logs);
    this.emit("logsChanged", this.logs);
    this.cloudUpsertLog(logEntry);
  }

  deleteLog(id) {
    this.logs = this.logs.filter((l) => l.id !== id);
    this.save(STORAGE_KEYS.LOGS, this.logs);
    this.emit("logsChanged", this.logs);
    this.cloudDelete("workout_logs", id);
  }

  clearLogs() {
    this.logs = [];
    this.save(STORAGE_KEYS.LOGS, this.logs);
    this.emit("logsChanged", this.logs);
    this.cloudClearLogs();
  }

  // --- ACTIVE WORKOUT SESSION ---
  getActiveSession() {
    return this.activeSession;
  }

  setActiveSession(session) {
    this.activeSession = session;
    this.save(STORAGE_KEYS.ACTIVE_SESSION, session);
    this.emit("sessionChanged", session);
    this.cloudSaveActiveSession(session);
  }

  clearActiveSession() {
    this.activeSession = null;
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SESSION);
    this.emit("sessionChanged", null);
    this.cloudClearActiveSession();
  }

  // --- USER SETTINGS ---
  getSettings() {
    return this.settings;
  }

  updateSettings(partial) {
    this.settings = { ...this.settings, ...partial };
    this.save(STORAGE_KEYS.USER_SETTINGS, this.settings);
    this.emit("settingsChanged", this.settings);
    this.cloudSaveSettings(this.settings);
  }

  // --- IMPORT / EXPORT DATA ---
  exportAllData() {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: this.settings,
      customExercises: this.customExercises,
      routines: this.routines,
      logs: this.logs
    };
    return JSON.stringify(data, null, 2);
  }

  importData(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (data.settings) this.updateSettings(data.settings);
      if (data.customExercises) {
        this.customExercises = data.customExercises;
        this.save(STORAGE_KEYS.CUSTOM_EXERCISES, this.customExercises);
        this.exercises = [...DEFAULT_EXERCISES, ...this.customExercises];
      }
      if (data.routines) {
        this.routines = data.routines;
        this.save(STORAGE_KEYS.ROUTINES, this.routines);
      }
      if (data.logs) {
        this.logs = data.logs;
        this.save(STORAGE_KEYS.LOGS, this.logs);
      }
      this.emit("dataReloaded", null);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // --- SUPABASE CLOUD SYNC HELPERS ---
  getCloudContext() {
    const sb = window.gymlifeSupabase ? window.gymlifeSupabase.getClient() : null;
    const user = window.gymlifeAuth ? window.gymlifeAuth.getCurrentUser() : null;
    if (!sb || !user || user.provider !== "supabase") return null;
    return { sb, userId: user.id };
  }

  async syncFromSupabase(userId) {
    const sb = window.gymlifeSupabase ? window.gymlifeSupabase.getClient() : null;
    if (!sb || !userId || this._syncing) return;
    this._syncing = true;

    try {
      const [profileRes, exRes, routineRes, logRes, sessionRes] = await Promise.all([
        sb.from("profiles").select("*").eq("id", userId).maybeSingle(),
        sb.from("custom_exercises").select("*").eq("user_id", userId),
        sb.from("routines").select("*").eq("user_id", userId),
        sb.from("workout_logs").select("*").eq("user_id", userId).order("workout_date", { ascending: false }),
        sb.from("active_sessions").select("*").eq("user_id", userId).maybeSingle()
      ]);

      if (profileRes.data) {
        const p = profileRes.data;
        this.settings = {
          ...this.settings,
          userName: p.full_name || this.settings.userName,
          unit: p.unit || this.settings.unit,
          weightKg: Number(p.weight_kg) || this.settings.weightKg,
          heightCm: Number(p.height_cm) || this.settings.heightCm,
          age: p.age || this.settings.age,
          gender: p.gender || this.settings.gender,
          activityLevel: p.activity_level || this.settings.activityLevel,
          goal: p.goal || this.settings.goal,
          sound: typeof p.sound === "boolean" ? p.sound : this.settings.sound,
          darkMode: typeof p.dark_mode === "boolean" ? p.dark_mode : this.settings.darkMode
        };
        this.save(STORAGE_KEYS.USER_SETTINGS, this.settings);
        this.emit("settingsChanged", this.settings);
      }

      if (exRes.data && exRes.data.length > 0) {
        this.customExercises = exRes.data.map((r) => ({
          id: r.id,
          name: r.name,
          muscleGroup: r.muscle_group,
          equipment: r.equipment,
          difficulty: r.difficulty,
          category: r.category,
          caloriesPerMin: Number(r.calories_per_min) || 6,
          defaultSets: r.default_sets || 3,
          defaultReps: r.default_reps || 10,
          restSeconds: r.rest_seconds || 60,
          gifUrl: r.gif_url || "",
          secondaryMuscles: r.secondary_muscles || [],
          instructions: r.instructions || [],
          tips: r.tips || "",
          isCustom: true
        }));
        this.save(STORAGE_KEYS.CUSTOM_EXERCISES, this.customExercises);
        this.exercises = [...DEFAULT_EXERCISES, ...this.customExercises];
        this.emit("exercisesChanged", this.exercises);
      }

      if (routineRes.data && routineRes.data.length > 0) {
        this.routines = routineRes.data.map((r) => ({
          id: r.id,
          title: r.title,
          category: r.category,
          difficulty: r.difficulty,
          durationMinutes: r.duration_minutes,
          targetMuscle: r.target_muscle,
          description: r.description,
          exerciseIds: r.exercise_ids || [],
          isCustom: r.is_custom
        }));
        this.save(STORAGE_KEYS.ROUTINES, this.routines);
        this.emit("routinesChanged", this.routines);
      }

      if (logRes.data) {
        if (logRes.data.length > 0) {
          this.logs = logRes.data.map((l) => ({
            id: l.id,
            routineId: l.routine_id,
            title: l.title,
            date: l.workout_date,
            durationSeconds: l.duration_seconds,
            caloriesBurned: l.calories_burned,
            totalVolume: Number(l.total_volume) || 0,
            exercises: l.exercises || [],
            notes: l.notes || ""
          }));
          this.save(STORAGE_KEYS.LOGS, this.logs);
          this.emit("logsChanged", this.logs);
        }
      }

      if (sessionRes.data && sessionRes.data.session_data) {
        this.activeSession = sessionRes.data.session_data;
        this.save(STORAGE_KEYS.ACTIVE_SESSION, this.activeSession);
        this.emit("sessionChanged", this.activeSession);
      }
    } catch (err) {
      console.warn("Supabase initial sync failed:", err);
    } finally {
      this._syncing = false;
    }
  }

  cloudUpsertCustomExercise(ex) {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from("custom_exercises").upsert({
      id: ex.id,
      user_id: ctx.userId,
      name: ex.name,
      muscle_group: ex.muscleGroup || "Full Body",
      equipment: ex.equipment || "Bodyweight",
      difficulty: ex.difficulty || "Intermediate",
      category: ex.category || "Strength",
      calories_per_min: ex.caloriesPerMin || 6,
      default_sets: ex.defaultSets || 3,
      default_reps: ex.defaultReps || 10,
      rest_seconds: ex.restSeconds || 60,
      gif_url: ex.gifUrl || "",
      secondary_muscles: ex.secondaryMuscles || [],
      instructions: ex.instructions || [],
      tips: ex.tips || ""
    }).then(({ error }) => error && console.warn("Sync custom_exercises:", error.message));
  }

  cloudUpsertRoutine(r) {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from("routines").upsert({
      id: r.id,
      user_id: ctx.userId,
      title: r.title,
      category: r.category || "Custom",
      difficulty: r.difficulty || "Intermediate",
      duration_minutes: r.durationMinutes || 45,
      target_muscle: r.targetMuscle || "Full Body",
      description: r.description || "",
      exercise_ids: r.exerciseIds || [],
      is_custom: Boolean(r.isCustom),
      updated_at: new Date().toISOString()
    }).then(({ error }) => error && console.warn("Sync routines:", error.message));
  }

  cloudUpsertLog(l) {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from("workout_logs").upsert({
      id: l.id,
      user_id: ctx.userId,
      routine_id: l.routineId || null,
      title: l.title || "Workout Session",
      workout_date: l.date || new Date().toISOString(),
      duration_seconds: l.durationSeconds || 0,
      calories_burned: l.caloriesBurned || 0,
      total_volume: l.totalVolume || 0,
      exercises: l.exercises || [],
      notes: l.notes || ""
    }).then(({ error }) => error && console.warn("Sync workout_logs:", error.message));
  }

  cloudDelete(table, id) {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from(table).delete().eq("user_id", ctx.userId).eq("id", id)
      .then(({ error }) => error && console.warn(`Delete ${table}:`, error.message));
  }

  cloudClearLogs() {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from("workout_logs").delete().eq("user_id", ctx.userId)
      .then(({ error }) => error && console.warn("Clear logs:", error.message));
  }

  cloudSaveActiveSession(session) {
    const ctx = this.getCloudContext();
    if (!ctx || !session) return;
    ctx.sb.from("active_sessions").upsert({
      user_id: ctx.userId,
      session_data: session,
      updated_at: new Date().toISOString()
    }).then(({ error }) => error && console.warn("Sync active_sessions:", error.message));
  }

  cloudClearActiveSession() {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from("active_sessions").delete().eq("user_id", ctx.userId)
      .then(({ error }) => error && console.warn("Clear active_sessions:", error.message));
  }

  cloudSaveSettings(settings) {
    const ctx = this.getCloudContext();
    if (!ctx) return;
    ctx.sb.from("profiles").update({
      full_name: settings.userName || "Athlete",
      unit: settings.unit || "kg",
      weight_kg: settings.weightKg || 75,
      height_cm: settings.heightCm || 178,
      age: settings.age || 26,
      gender: settings.gender || "male",
      activity_level: settings.activityLevel || "moderate",
      goal: settings.goal || "Muscle Gain",
      sound: typeof settings.sound === "boolean" ? settings.sound : true,
      dark_mode: typeof settings.darkMode === "boolean" ? settings.darkMode : true,
      updated_at: new Date().toISOString()
    }).eq("id", ctx.userId)
      .then(({ error }) => error && console.warn("Sync profiles:", error.message));
  }

  // --- PUB/SUB ---
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  emit(event, payload) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach((cb) => {
        try {
          cb(payload);
        } catch (e) {
          console.error(`Error in listener for ${event}:`, e);
        }
      });
    }
  }

  // --- HELPER STORAGE ---
  load(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val ? JSON.parse(val) : fallback;
    } catch (e) {
      console.warn("Storage load error:", e);
      return fallback;
    }
  }

  save(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.warn("Storage save error:", e);
    }
  }
}

// Global singleton instance
window.appState = new StateManager();
