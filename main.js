
const API_KEY = "cc0a53c51768c989dd966f2d245c32a1";

function getMoonPhase() {
    const phases = ["🌑", "🌒", "🌓", "🌔", "🌕", "🌖", "🌗", "🌘"];
    const names = ["Luna nueva", "Creciente", "Cuarto creciente", "Gibosa creciente", "Luna llena", "Gibosa menguante", "Cuarto menguante", "Menguante"];
    const known = new Date(2000, 0, 6);
    const diff = (new Date() - known) / (1000 * 60 * 60 * 24);
    const cycle = ((diff % 29.53) + 29.53) % 29.53;
    const i = Math.floor(cycle / (29.53 / 8));
    return { emoji: phases[i], name: names[i] };
}

function windDir(deg) {
    const dirs = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
    return dirs[Math.round(deg / 45) % 8];
}

function getScoreClass(s) {
    if (s >= 75) return "great";
    if (s >= 50) return "good";
    if (s >= 30) return "ok";
    return "bad";
}

function getScoreLabel(s) {
    if (s >= 75) return "Excelente para surfear";
    if (s >= 50) return "Buenas condiciones";
    if (s >= 30) return "Condiciones aceptables";
    return "No recomendable hoy";
}

function dayName(dt) {
    return new Date(dt * 1000).toLocaleDateString("es-ES", { weekday: "short" });
}

async function buscar() {
    const city = document.getElementById("city").value.trim();
    if (!city) return;
    document.getElementById("resultado").innerHTML = '<div class="loading">Cargando...</div>';

    try {
        const wRes = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=es`);
        if (!wRes.ok) throw new Error("Ciudad no encontrada. Probá agregar el país, ej: Mar del Plata, AR");
        const w = await wRes.json();

        const fRes = await fetch(`https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric&lang=es`);
        const f = await fRes.json();

        const marineRes = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${w.coord.lat}&longitude=${w.coord.lon}&hourly=wave_height,wave_period&timezone=auto&forecast_days=1`);
        let waveHeight = 1.2, wavePeriod = 9;
        if (marineRes.ok) {
            const m = await marineRes.json();
            if (m.hourly?.wave_height) {
                const vals = m.hourly.wave_height.filter(v => v !== null);
                if (vals.length) waveHeight = vals.reduce((a, b) => a + b, 0) / vals.length;
            }
            if (m.hourly?.wave_period) {
                const vals = m.hourly.wave_period.filter(v => v !== null);
                if (vals.length) wavePeriod = vals.reduce((a, b) => a + b, 0) / vals.length;
            }
        }

        const wind = w.wind.speed * 3.6;
        let score = 100;
        if (wind > 15) score -= 25; else if (wind > 8) score -= 10;
        if (waveHeight < 0.5) score -= 30; else if (waveHeight > 4) score -= 20;
        if (wavePeriod < 8) score -= 20; else if (wavePeriod >= 12) score += 10;
        score = Math.max(0, Math.min(100, score));

        const daily = {};
        f.list.forEach(item => {
            const day = new Date(item.dt * 1000).toDateString();
            if (!daily[day]) daily[day] = item;
        });
        const days = Object.values(daily).slice(0, 5);
        const moon = getMoonPhase();

        document.getElementById("resultado").innerHTML = `
        <div class="glass main-glass">
          <div class="city-header">
            <div>
              <div class="city-name">${w.name}, ${w.sys.country}</div>
              <div class="city-desc">${w.weather[0].description}</div>
            </div>
            <div class="temp-big">${Math.round(w.main.temp)}<span>°C</span></div>
          </div>

          <div class="cards">
            <div class="card"><div class="icon">💨</div><div class="label">Viento</div><div class="value">${Math.round(wind)}<span class="unit"> km/h</span></div></div>
            <div class="card"><div class="icon">🧭</div><div class="label">Dirección</div><div class="value">${windDir(w.wind.deg || 0)}</div></div>
            <div class="card"><div class="icon">💧</div><div class="label">Humedad</div><div class="value">${w.main.humidity}<span class="unit">%</span></div></div>
            <div class="card"><div class="icon">👁️</div><div class="label">Visib.</div><div class="value">${Math.round((w.visibility || 10000) / 1000)}<span class="unit">km</span></div></div>
            <div class="card"><div class="icon">🌊</div><div class="label">Olas</div><div class="value">${waveHeight.toFixed(1)}<span class="unit">m</span></div></div>
            <div class="card"><div class="icon">⏱️</div><div class="label">Período</div><div class="value">${Math.round(wavePeriod)}<span class="unit">s</span></div></div>
            <div class="card"><div class="icon">${moon.emoji}</div><div class="label">Luna</div><div class="value" style="font-size:12px;line-height:1.3">${moon.name}</div></div>
            <div class="card"><div class="icon">🌡️</div><div class="label">Sensación</div><div class="value">${Math.round(w.main.feels_like)}<span class="unit">°C</span></div></div>
          </div>

          <div class="surf-bar glass">
            <div class="score-ring ${getScoreClass(score)}">
              <span class="num">${score}</span>
              <span class="lbl">/100</span>
            </div>
            <div class="surf-text">
              <div class="title">${getScoreLabel(score)}</div>
              <div class="desc">Olas ${waveHeight.toFixed(1)}m · Período ${Math.round(wavePeriod)}s · Viento ${windDir(w.wind.deg || 0)} ${Math.round(wind)} km/h</div>
            </div>
          </div>

          <div class="section-label">próximos 5 días</div>
          <div class="forecast">
            ${days.map(d => `
              <div class="day">
                <div class="dname">${dayName(d.dt)}</div>
                <div class="dtemp">${Math.round(d.main.temp)}°</div>
                <div class="ddesc">${d.weather[0].description}</div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } catch (err) {
        document.getElementById("resultado").innerHTML = `<div class="error">⚠️ ${err.message}</div>`;
    }
}

document.getElementById("city").addEventListener("keydown", e => {
    if (e.key === "Enter") buscar();
});