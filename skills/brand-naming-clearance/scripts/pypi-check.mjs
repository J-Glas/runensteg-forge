// Verify PyPI namespace status for a name (with control).
const name = process.argv[2] || "scivona";
const control = "zzqxjwvblorpt";
const res = async (p) => {
  const r = await fetch(`https://pypi.org/project/${p}/`, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } });
  const t = await r.text();
  const title = (t.match(/<title>([^<]*)<\/title>/) || [])[1];
  return { status: r.status, title };
};
console.log("CONTROL:", JSON.stringify(await res(control)));
console.log(name.toUpperCase() + ":", JSON.stringify(await res(name)));
