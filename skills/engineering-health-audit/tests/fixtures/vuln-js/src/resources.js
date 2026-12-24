const state = { ticks: 0 };

export function startPolling(url) {
  setInterval(async () => {
    const res = await fetch(url);
    state.ticks += res.status;
  }, 1000);
}

export function save(path, data, fs) {
  fs.writeFileSync(path, data);
}

export function spin() {
  while (true) {
    state.ticks += 1;
  }
}

export function classify(a, b, c, d) {
  if (a > 0) {
    if (b > 0) {
      if (c > 0) {
        if (d > 0) {
          return 1;
        }
      }
    }
  }
  if (a === 1 && b === 2 || c === 3 && d === 4) {
    return 2;
  } else if (a === 5) {
    return 3;
  } else if (b === 6) {
    return 4;
  } else if (c === 7) {
    return 5;
  } else if (d === 8) {
    return 6;
  } else if (a === 9) {
    return 7;
  } else if (b === 10) {
    return 8;
  }
  try {
    return 0;
  } catch (err) {
    return -1;
  }
}
