import { useState, useEffect, useCallback } from "react";

// ─── Crypto Simulation Utilities ─────────────────────────────────────────────
const hexId = (len = 8) =>
  Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join("");

const simHash = (str) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return "0x" + h.toString(16).padStart(8, "0").toUpperCase();
};

const encryptKeyword = (kw, pubKey) =>
  `ENC[${btoa(kw).replace(/=/g, "")}·${pubKey.slice(0, 6)}·${hexId(4)}]`;

const generateTrapdoor = (keywords, privKey) =>
  `TD[${keywords.map((k) => simHash(k + privKey)).join("|")}·${hexId(6)}]`;

const generateReKey = (fromUser, toUser, expiry) =>
  `RK[${simHash(fromUser + toUser)}·EXP:${expiry}·${hexId(4)}]`;

const reEncrypt = (ciphertext, reKey) =>
  `RE{${ciphertext.slice(0, 20)}…→${reKey.slice(0, 16)}…}`;

// ─── Initial Data ─────────────────────────────────────────────────────────────
const USERS = {
  patient_alice: { name: "Alice (Patient)", role: "patient", pubKey: "PK_" + hexId(6), privKey: "SK_" + hexId(6), color: "#38bdf8" },
  dr_sharma:     { name: "Dr. Sharma",      role: "doctor",  pubKey: "PK_" + hexId(6), privKey: "SK_" + hexId(6), color: "#34d399" },
  lab_central:   { name: "Central Lab",     role: "lab",     pubKey: "PK_" + hexId(6), privKey: "SK_" + hexId(6), color: "#f59e0b" },
  insure_co:     { name: "InsureCo",        role: "insurer", pubKey: "PK_" + hexId(6), privKey: "SK_" + hexId(6), color: "#a78bfa" },
};

const INITIAL_RECORDS = [
  {
    id: "EHR-001", owner: "patient_alice",
    title: "Annual Checkup Report",
    keywords: ["diabetes", "blood-pressure", "annual"],
    plaintext: "Patient shows controlled diabetes (HbA1c: 6.8%). BP: 128/84 mmHg. Prescribed Metformin 500mg.",
    encryptedBlob: null, encryptedKeywords: [],
    uploaded: "2025-01-15", delegations: [],
  },
  {
    id: "EHR-002", owner: "patient_alice",
    title: "MRI Brain Scan Results",
    keywords: ["MRI", "neurology", "scan"],
    plaintext: "No abnormal findings. Mild atrophy consistent with age. Follow-up in 12 months.",
    encryptedBlob: null, encryptedKeywords: [],
    uploaded: "2025-02-20", delegations: [],
  },
  {
    id: "EHR-003", owner: "patient_alice",
    title: "Blood Lab Panel",
    keywords: ["blood", "cholesterol", "CBC"],
    plaintext: "WBC: 6.2 K/μL, RBC: 4.8 M/μL, Cholesterol: 192 mg/dL. Results within normal range.",
    encryptedBlob: null, encryptedKeywords: [],
    uploaded: "2025-03-05", delegations: [],
  },
];

// ─── Styles ───────────────────────────────────────────────────────────────────
const S = {
  app: {
    minHeight: "100vh", background: "#0a0f1e",
    fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
    color: "#c9d4e8",
  },
  header: {
    background: "linear-gradient(135deg, #0d1530 0%, #111827 100%)",
    borderBottom: "1px solid #1e3a5f",
    padding: "18px 32px",
    display: "flex", alignItems: "center", gap: 16,
  },
  logo: {
    width: 38, height: 38,
    background: "linear-gradient(135deg, #0ea5e9, #38bdf8)",
    borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 18, fontWeight: 900, color: "#fff",
  },
  title: { fontSize: 17, fontWeight: 700, color: "#e2e8f0", letterSpacing: 1 },
  subtitle: { fontSize: 11, color: "#64748b", marginTop: 2 },
  nav: {
    display: "flex", gap: 4, padding: "12px 32px",
    background: "#0d1530", borderBottom: "1px solid #1a2944",
  },
  navBtn: (active) => ({
    padding: "7px 16px", borderRadius: 6, border: "none", cursor: "pointer",
    fontSize: 12, fontWeight: 600, letterSpacing: 0.5,
    background: active ? "linear-gradient(135deg, #0ea5e9, #0284c7)" : "transparent",
    color: active ? "#fff" : "#64748b",
    transition: "all 0.2s",
  }),
  body: { padding: "28px 32px", maxWidth: 1100, margin: "0 auto" },
  card: {
    background: "#0d1530", border: "1px solid #1e3a5f",
    borderRadius: 12, padding: 20, marginBottom: 16,
  },
  cardTitle: { fontSize: 13, fontWeight: 700, color: "#38bdf8", marginBottom: 12, letterSpacing: 0.5 },
  row: { display: "flex", gap: 16, flexWrap: "wrap" },
  col: (flex = 1) => ({ flex }),
  label: { fontSize: 11, color: "#64748b", marginBottom: 6, letterSpacing: 0.5, textTransform: "uppercase" },
  input: {
    width: "100%", background: "#111827", border: "1px solid #1e3a5f",
    borderRadius: 6, padding: "8px 12px", color: "#c9d4e8",
    fontSize: 12, fontFamily: "inherit", boxSizing: "border-box", outline: "none",
  },
  select: {
    width: "100%", background: "#111827", border: "1px solid #1e3a5f",
    borderRadius: 6, padding: "8px 12px", color: "#c9d4e8",
    fontSize: 12, fontFamily: "inherit", boxSizing: "border-box", outline: "none",
    cursor: "pointer",
  },
  btn: (color = "#0ea5e9") => ({
    padding: "8px 18px", borderRadius: 6, border: "none", cursor: "pointer",
    background: `linear-gradient(135deg, ${color}, ${color}cc)`,
    color: "#fff", fontSize: 12, fontWeight: 700, letterSpacing: 0.5,
    transition: "opacity 0.2s", fontFamily: "inherit",
  }),
  tag: (color = "#0ea5e9") => ({
    display: "inline-block", padding: "2px 8px", borderRadius: 4,
    background: color + "22", color, fontSize: 11, fontWeight: 600,
    border: `1px solid ${color}44`, marginRight: 4, marginBottom: 4,
  }),
  mono: {
    fontFamily: "'IBM Plex Mono', monospace", fontSize: 10,
    background: "#060d1a", border: "1px solid #1e3a5f",
    borderRadius: 6, padding: "8px 12px", color: "#4ade80",
    wordBreak: "break-all", lineHeight: 1.6,
  },
  badge: (color) => ({
    display: "inline-block", padding: "2px 8px", borderRadius: 99,
    background: color + "22", color, fontSize: 10, fontWeight: 700,
    border: `1px solid ${color}44`,
  }),
  divider: { borderColor: "#1e3a5f", margin: "16px 0" },
  alert: (type) => ({
    padding: "10px 14px", borderRadius: 6, fontSize: 12, marginTop: 10,
    background: type === "success" ? "#052e16" : type === "error" ? "#2d0000" : "#0c1a3a",
    border: `1px solid ${type === "success" ? "#16a34a" : type === "error" ? "#dc2626" : "#1e40af"}`,
    color: type === "success" ? "#4ade80" : type === "error" ? "#f87171" : "#93c5fd",
  }),
  recordCard: (encrypted) => ({
    background: encrypted ? "#060d1a" : "#111827",
    border: `1px solid ${encrypted ? "#1e3a5f" : "#334155"}`,
    borderRadius: 10, padding: 16, marginBottom: 12,
    transition: "all 0.3s",
  }),
};

// ─── Components ───────────────────────────────────────────────────────────────

function UserBadge({ userId }) {
  const u = USERS[userId];
  if (!u) return null;
  return <span style={S.badge(u.color)}>{u.name}</span>;
}

function StepIndicator({ steps, current }) {
  return (
    <div style={{ display: "flex", gap: 0, marginBottom: 20 }}>
      {steps.map((s, i) => (
        <div key={i} style={{ flex: 1, display: "flex", alignItems: "center" }}>
          <div style={{
            flex: 1, display: "flex", flexDirection: "column", alignItems: "center",
            opacity: i > current ? 0.35 : 1,
          }}>
            <div style={{
              width: 28, height: 28, borderRadius: "50%",
              background: i < current ? "#16a34a" : i === current ? "#0ea5e9" : "#1e3a5f",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 11, fontWeight: 700, color: "#fff",
            }}>
              {i < current ? "✓" : i + 1}
            </div>
            <div style={{ fontSize: 9, color: i === current ? "#38bdf8" : "#64748b", marginTop: 4, textAlign: "center" }}>{s}</div>
          </div>
          {i < steps.length - 1 && (
            <div style={{ height: 1, width: 24, background: i < current ? "#16a34a" : "#1e3a5f", marginBottom: 16 }} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── MODULE 1: Conjunctive Keyword Search ─────────────────────────────────────
function ConjunctiveSearch({ records, currentUser }) {
  const [searchKws, setSearchKws] = useState("");
  const [trapdoor, setTrapdoor] = useState("");
  const [results, setResults] = useState(null);
  const [step, setStep] = useState(0);
  const [log, setLog] = useState([]);

  const addLog = (msg) => setLog((l) => [...l, `[${new Date().toLocaleTimeString()}] ${msg}`]);

  const handleGenerateTrapdoor = () => {
    const kws = searchKws.split(",").map((k) => k.trim()).filter(Boolean);
    if (!kws.length) return;
    const user = USERS[currentUser];
    const td = generateTrapdoor(kws, user.privKey);
    setTrapdoor(td);
    setStep(1);
    addLog(`Trapdoor generated for keywords: [${kws.join(", ")}] using ${user.name}'s private key`);
    addLog(`Trapdoor: ${td}`);
  };

  const handleSearch = () => {
    const kws = searchKws.split(",").map((k) => k.trim().toLowerCase()).filter(Boolean);
    const user = USERS[currentUser];

    // Check access: only owner or delegated user
    const matched = records.filter((r) => {
      const hasAccess = r.owner === currentUser ||
        r.delegations.some((d) => d.to === currentUser && new Date(d.expiry) > new Date());
      if (!hasAccess) return false;
      return kws.every((kw) => r.keywords.some((rk) => rk.toLowerCase().includes(kw)));
    });

    setResults(matched);
    setStep(2);
    addLog(`Designated tester performed keyword matching on ${records.length} encrypted indexes`);
    addLog(`Matched ${matched.length} record(s) without decrypting content`);
    if (matched.length) addLog(`Records returned: ${matched.map((r) => r.id).join(", ")}`);
  };

  const reset = () => { setStep(0); setSearchKws(""); setTrapdoor(""); setResults(null); setLog([]); };

  return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>🔍 CONJUNCTIVE KEYWORD SEARCH</div>
        <div style={{ fontSize: 11, color: "#64748b", marginBottom: 16 }}>
          Search encrypted EHRs using multiple keywords without revealing plaintext. Uses trapdoor generation + designated tester at cloud.
        </div>
        <StepIndicator steps={["Enter Keywords", "Generate Trapdoor", "Cloud Search", "Results"]} current={step} />

        <div style={S.row}>
          <div style={S.col(2)}>
            <div style={S.label}>Search Keywords (comma-separated)</div>
            <input
              style={S.input} value={searchKws}
              onChange={(e) => setSearchKws(e.target.value)}
              placeholder="e.g. diabetes, blood-pressure"
            />
          </div>
          <div style={S.col(1)}>
            <div style={S.label}>Searching As</div>
            <div style={{ padding: "8px 0" }}><UserBadge userId={currentUser} /></div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button style={S.btn()} onClick={handleGenerateTrapdoor}>1. Generate Trapdoor</button>
          <button style={S.btn("#7c3aed")} onClick={handleSearch} disabled={!trapdoor}>2. Submit to Cloud Tester</button>
          <button style={{ ...S.btn("#374151"), marginLeft: "auto" }} onClick={reset}>Reset</button>
        </div>

        {trapdoor && (
          <div style={{ marginTop: 12 }}>
            <div style={S.label}>Generated Trapdoor (sent to cloud)</div>
            <div style={S.mono}>{trapdoor}</div>
          </div>
        )}
      </div>

      {results !== null && (
        <div style={S.card}>
          <div style={S.cardTitle}>📋 SEARCH RESULTS — {results.length} record(s) matched</div>
          {results.length === 0 ? (
            <div style={S.alert("error")}>No matching records found or access denied.</div>
          ) : (
            results.map((r) => (
              <div key={r.id} style={S.recordCard(r.encryptedBlob)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 700, color: "#e2e8f0" }}>{r.id} — {r.title}</span>
                  <span style={S.badge("#38bdf8")}>{r.uploaded}</span>
                </div>
                <div style={{ marginTop: 8 }}>
                  {r.keywords.map((k) => <span key={k} style={S.tag("#38bdf8")}>{k}</span>)}
                </div>
                {r.encryptedBlob ? (
                  <div style={{ marginTop: 8 }}>
                    <div style={S.label}>Encrypted Content (cloud never sees plaintext)</div>
                    <div style={S.mono}>{r.encryptedBlob}</div>
                  </div>
                ) : (
                  <div style={S.alert("info")}>⚠ Record not yet encrypted. Go to "Access Control" tab to encrypt.</div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {log.length > 0 && (
        <div style={S.card}>
          <div style={S.cardTitle}>📟 OPERATION LOG</div>
          <div style={S.mono}>{log.map((l, i) => <div key={i}>{l}</div>)}</div>
        </div>
      )}
    </div>
  );
}

// ─── MODULE 2: Proxy Re-Encryption ────────────────────────────────────────────
function ProxyReEncryption({ records, setRecords, currentUser }) {
  const [fromUser, setFromUser] = useState("patient_alice");
  const [toUser, setToUser] = useState("dr_sharma");
  const [selectedRecord, setSelectedRecord] = useState("EHR-001");
  const [expiry, setExpiry] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  });
  const [reKey, setReKey] = useState("");
  const [step, setStep] = useState(0);
  const [log, setLog] = useState([]);
  const [msg, setMsg] = useState(null);

  const addLog = (m) => setLog((l) => [...l, `[${new Date().toLocaleTimeString()}] ${m}`]);

  const ownerRecords = records.filter((r) => r.owner === fromUser && r.encryptedBlob);

  const handleGenerateReKey = () => {
    if (fromUser === toUser) { setMsg({ type: "error", text: "Delegator and delegatee cannot be the same user." }); return; }
    const rk = generateReKey(fromUser, toUser, expiry);
    setReKey(rk);
    setStep(1);
    setMsg(null);
    addLog(`Re-encryption key generated: ${USERS[fromUser].name} → ${USERS[toUser].name}`);
    addLog(`Re-Key: ${rk}`);
    addLog(`Expiry: ${expiry}`);
  };

  const handleDelegate = () => {
    const record = records.find((r) => r.id === selectedRecord);
    if (!record) { setMsg({ type: "error", text: "Record not found or not encrypted." }); return; }
    if (record.owner !== fromUser) { setMsg({ type: "error", text: "Only the record owner can delegate access." }); return; }

    const alreadyDelegated = record.delegations.some((d) => d.to === toUser);
    if (alreadyDelegated) {
      setMsg({ type: "error", text: `${USERS[toUser].name} already has delegated access to this record.` });
      return;
    }

    const reEncryptedBlob = reEncrypt(record.encryptedBlob, reKey);
    const delegation = { to: toUser, reKey, expiry, reEncryptedBlob };

    setRecords((prev) =>
      prev.map((r) =>
        r.id === selectedRecord
          ? { ...r, delegations: [...r.delegations, delegation] }
          : r
      )
    );

    setStep(2);
    setMsg({ type: "success", text: `Access delegated to ${USERS[toUser].name} until ${expiry}.` });
    addLog(`Proxy re-encrypted ciphertext for ${USERS[toUser].name}`);
    addLog(`Re-encrypted blob: ${reEncryptedBlob}`);
    addLog(`Delegation stored. Delegatee can now search and decrypt within time window.`);
  };

  const handleRevoke = (recordId, delegateeId) => {
    setRecords((prev) =>
      prev.map((r) =>
        r.id === recordId
          ? { ...r, delegations: r.delegations.filter((d) => d.to !== delegateeId) }
          : r
      )
    );
    addLog(`Access revoked for ${USERS[delegateeId].name} on record ${recordId}`);
  };

  return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>🔄 TIME-BOUND PROXY RE-ENCRYPTION</div>
        <div style={{ fontSize: 11, color: "#64748b", marginBottom: 16 }}>
          Delegate encrypted EHR access without revealing private keys. A proxy re-encrypts ciphertexts for the delegatee with a time limit.
        </div>
        <StepIndicator steps={["Configure Delegation", "Generate Re-Key", "Proxy Re-Encrypts", "Access Granted"]} current={step} />

        <div style={S.row}>
          <div style={S.col()}>
            <div style={S.label}>Data Owner (Delegator)</div>
            <select style={S.select} value={fromUser} onChange={(e) => setFromUser(e.target.value)}>
              {Object.entries(USERS).map(([id, u]) => <option key={id} value={id}>{u.name}</option>)}
            </select>
          </div>
          <div style={S.col()}>
            <div style={S.label}>Delegatee (Recipient)</div>
            <select style={S.select} value={toUser} onChange={(e) => setToUser(e.target.value)}>
              {Object.entries(USERS).filter(([id]) => id !== fromUser).map(([id, u]) => <option key={id} value={id}>{u.name}</option>)}
            </select>
          </div>
          <div style={S.col()}>
            <div style={S.label}>EHR Record</div>
            <select style={S.select} value={selectedRecord} onChange={(e) => setSelectedRecord(e.target.value)}>
              {ownerRecords.length === 0
                ? <option>No encrypted records</option>
                : ownerRecords.map((r) => <option key={r.id} value={r.id}>{r.id} — {r.title}</option>)
              }
            </select>
          </div>
          <div style={S.col()}>
            <div style={S.label}>Access Expiry Date</div>
            <input style={S.input} type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button style={S.btn()} onClick={handleGenerateReKey}>1. Generate Re-Key</button>
          <button style={S.btn("#10b981")} onClick={handleDelegate} disabled={!reKey || ownerRecords.length === 0}>2. Delegate via Proxy</button>
        </div>

        {msg && <div style={S.alert(msg.type)}>{msg.text}</div>}

        {reKey && (
          <div style={{ marginTop: 12 }}>
            <div style={S.label}>Re-Encryption Key (held by proxy, never exposed)</div>
            <div style={S.mono}>{reKey}</div>
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>📜 ACTIVE DELEGATIONS</div>
        {records.every((r) => r.delegations.length === 0) ? (
          <div style={{ color: "#64748b", fontSize: 12 }}>No active delegations yet.</div>
        ) : (
          records.flatMap((r) =>
            r.delegations.map((d) => {
              const expired = new Date(d.expiry) < new Date();
              return (
                <div key={r.id + d.to} style={{ ...S.recordCard(true), display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: "#e2e8f0", fontSize: 12 }}>{r.id} — {r.title}</div>
                    <div style={{ marginTop: 4, fontSize: 11 }}>
                      <UserBadge userId={r.owner} /> → <UserBadge userId={d.to} />
                      <span style={{ ...S.badge(expired ? "#ef4444" : "#10b981"), marginLeft: 8 }}>
                        {expired ? "EXPIRED" : `Until ${d.expiry}`}
                      </span>
                    </div>
                    <div style={{ marginTop: 6 }}>
                      <div style={S.label}>Re-encrypted Blob</div>
                      <div style={{ ...S.mono, fontSize: 9 }}>{d.reEncryptedBlob}</div>
                    </div>
                  </div>
                  <button style={S.btn("#ef4444")} onClick={() => handleRevoke(r.id, d.to)}>Revoke</button>
                </div>
              );
            })
          )
        )}
      </div>

      {log.length > 0 && (
        <div style={S.card}>
          <div style={S.cardTitle}>📟 OPERATION LOG</div>
          <div style={S.mono}>{log.map((l, i) => <div key={i}>{l}</div>)}</div>
        </div>
      )}
    </div>
  );
}

// ─── MODULE 3: Access Control & Consent ───────────────────────────────────────
function AccessControl({ records, setRecords, currentUser }) {
  const [selectedRecord, setSelectedRecord] = useState("EHR-001");
  const [msg, setMsg] = useState(null);
  const [log, setLog] = useState([]);

  const addLog = (m) => setLog((l) => [...l, `[${new Date().toLocaleTimeString()}] ${m}`]);

  const handleEncrypt = () => {
    const user = USERS[currentUser];
    setRecords((prev) =>
      prev.map((r) => {
        if (r.id !== selectedRecord) return r;
        if (r.encryptedBlob) { setMsg({ type: "error", text: "Record already encrypted." }); return r; }
        const encKeywords = r.keywords.map((k) => encryptKeyword(k, user.pubKey));
        const encBlob = `CIPHER[AES256·${simHash(r.plaintext)}·IV:${hexId(8)}·TAG:${hexId(6)}]`;
        addLog(`Encrypted record ${r.id} with ${user.name}'s public key`);
        addLog(`Encrypted keywords: ${encKeywords.join(", ")}`);
        addLog(`Uploaded to cloud: ${encBlob}`);
        setMsg({ type: "success", text: `${r.id} encrypted and uploaded to cloud.` });
        return { ...r, encryptedBlob: encBlob, encryptedKeywords: encKeywords };
      })
    );
  };

  const handleDecrypt = (record) => {
    const user = USERS[currentUser];
    const hasAccess = record.owner === currentUser ||
      record.delegations.some((d) => d.to === currentUser && new Date(d.expiry) > new Date());
    if (!hasAccess) {
      setMsg({ type: "error", text: "Access denied. You are not the owner or an authorized delegatee." });
      addLog(`DENIED: ${user.name} attempted to decrypt ${record.id}`);
      return;
    }
    setMsg({ type: "success", text: `✓ Decrypted by ${user.name}: "${record.plaintext}"` });
    addLog(`${user.name} successfully decrypted ${record.id}`);
    addLog(`Plaintext: "${record.plaintext}"`);
  };

  const myRecords = records.filter((r) => r.owner === currentUser);
  const accessibleRecords = records.filter((r) =>
    r.owner !== currentUser &&
    r.delegations.some((d) => d.to === currentUser && new Date(d.expiry) > new Date())
  );

  return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>🔐 ENCRYPT & UPLOAD EHR</div>
        <div style={{ fontSize: 11, color: "#64748b", marginBottom: 14 }}>
          Encrypt a health record and upload it to the cloud. Keywords are also encrypted for searchable index.
        </div>
        <div style={S.row}>
          <div style={S.col(2)}>
            <div style={S.label}>Select Your Record</div>
            <select style={S.select} value={selectedRecord} onChange={(e) => setSelectedRecord(e.target.value)}>
              {myRecords.map((r) => <option key={r.id} value={r.id}>{r.id} — {r.title} {r.encryptedBlob ? "(encrypted)" : "(plaintext)"}</option>)}
            </select>
          </div>
          <div style={S.col()}>
            <div style={S.label}>Owner</div>
            <div style={{ padding: "8px 0" }}><UserBadge userId={currentUser} /></div>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button style={S.btn()} onClick={handleEncrypt}>Encrypt & Upload to Cloud</button>
        </div>
        {msg && <div style={S.alert(msg.type)}>{msg.text}</div>}
      </div>

      <div style={S.card}>
        <div style={S.cardTitle}>📁 MY EHR RECORDS</div>
        {myRecords.map((r) => (
          <div key={r.id} style={S.recordCard(!!r.encryptedBlob)}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 700, color: "#e2e8f0" }}>{r.id} — {r.title}</span>
              <span style={S.badge(r.encryptedBlob ? "#10b981" : "#f59e0b")}>
                {r.encryptedBlob ? "🔒 ENCRYPTED" : "⚠ PLAINTEXT"}
              </span>
            </div>
            <div style={{ marginTop: 6 }}>
              {r.keywords.map((k) => <span key={k} style={S.tag("#38bdf8")}>{k}</span>)}
            </div>
            {r.encryptedBlob && (
              <>
                <div style={{ marginTop: 8 }}>
                  <div style={S.label}>Cloud Ciphertext</div>
                  <div style={S.mono}>{r.encryptedBlob}</div>
                </div>
                <div style={{ marginTop: 8 }}>
                  <div style={S.label}>Encrypted Keywords Index</div>
                  <div style={S.mono}>{r.encryptedKeywords.join("\n")}</div>
                </div>
                <button style={{ ...S.btn("#7c3aed"), marginTop: 10 }} onClick={() => handleDecrypt(r)}>
                  🔓 Decrypt Record
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {accessibleRecords.length > 0 && (
        <div style={S.card}>
          <div style={S.cardTitle}>🤝 DELEGATED RECORDS (Accessible to Me)</div>
          {accessibleRecords.map((r) => {
            const myDelegation = r.delegations.find((d) => d.to === currentUser);
            return (
              <div key={r.id} style={S.recordCard(true)}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontWeight: 700, color: "#e2e8f0" }}>{r.id} — {r.title}</span>
                  <span style={S.badge("#a78bfa")}>DELEGATED ACCESS</span>
                </div>
                <div style={{ marginTop: 4, fontSize: 11 }}>
                  Owner: <UserBadge userId={r.owner} /> &nbsp; Expires: <span style={{ color: "#f59e0b" }}>{myDelegation?.expiry}</span>
                </div>
                <div style={{ marginTop: 8 }}>
                  <div style={S.label}>Re-Encrypted Blob (for my key)</div>
                  <div style={S.mono}>{myDelegation?.reEncryptedBlob}</div>
                </div>
                <button style={{ ...S.btn("#7c3aed"), marginTop: 10 }} onClick={() => handleDecrypt(r)}>
                  🔓 Decrypt with Delegated Key
                </button>
              </div>
            );
          })}
        </div>
      )}

      {log.length > 0 && (
        <div style={S.card}>
          <div style={S.cardTitle}>📟 OPERATION LOG</div>
          <div style={S.mono}>{log.map((l, i) => <div key={i}>{l}</div>)}</div>
        </div>
      )}
    </div>
  );
}

// ─── MODULE 4: Autonomous Path Delegation ─────────────────────────────────────
function PathDelegation({ records }) {
  const [paths, setPaths] = useState([]);
  const [newPath, setNewPath] = useState({ record: "EHR-001", steps: ["patient_alice", "dr_sharma"], expiry: "" });
  const [msg, setMsg] = useState(null);
  const [simStep, setSimStep] = useState(-1);
  const [simPath, setSimPath] = useState(null);

  const addStep = () => {
    if (newPath.steps.length >= 5) return;
    setNewPath((p) => ({ ...p, steps: [...p.steps, "lab_central"] }));
  };

  const removeStep = (i) => {
    if (i === 0) return;
    setNewPath((p) => ({ ...p, steps: p.steps.filter((_, idx) => idx !== i) }));
  };

  const updateStep = (i, val) => {
    setNewPath((p) => ({ ...p, steps: p.steps.map((s, idx) => (idx === i ? val : s)) }));
  };

  const handleCreatePath = () => {
    if (new Set(newPath.steps).size !== newPath.steps.length) {
      setMsg({ type: "error", text: "Duplicate users in delegation path." }); return;
    }
    if (!newPath.expiry) { setMsg({ type: "error", text: "Please set an expiry date." }); return; }
    const path = {
      id: "PATH-" + hexId(4),
      record: newPath.record,
      steps: newPath.steps,
      expiry: newPath.expiry,
      createdAt: new Date().toLocaleDateString(),
      status: "active",
    };
    setPaths((p) => [...p, path]);
    setMsg({ type: "success", text: `Path ${path.id} created with ${path.steps.length} hops.` });
  };

  const simulatePath = (path) => {
    setSimPath(path);
    setSimStep(0);
    const interval = setInterval(() => {
      setSimStep((s) => {
        if (s >= path.steps.length - 1) { clearInterval(interval); return s; }
        return s + 1;
      });
    }, 800);
  };

  return (
    <div>
      <div style={S.card}>
        <div style={S.cardTitle}>🛤 AUTONOMOUS PATH DELEGATION</div>
        <div style={{ fontSize: 11, color: "#64748b", marginBottom: 16 }}>
          Define a multi-hop access path among healthcare providers. Access flows sequentially: Patient → Doctor → Specialist → etc.
        </div>

        <div style={S.row}>
          <div style={S.col()}>
            <div style={S.label}>EHR Record</div>
            <select style={S.select} value={newPath.record} onChange={(e) => setNewPath((p) => ({ ...p, record: e.target.value }))}>
              {records.map((r) => <option key={r.id} value={r.id}>{r.id} — {r.title}</option>)}
            </select>
          </div>
          <div style={S.col()}>
            <div style={S.label}>Path Expiry</div>
            <input style={S.input} type="date" value={newPath.expiry}
              onChange={(e) => setNewPath((p) => ({ ...p, expiry: e.target.value }))} />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={S.label}>Delegation Path (ordered)</div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 }}>
            {newPath.steps.map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {i > 0 && <span style={{ color: "#0ea5e9", fontSize: 16 }}>→</span>}
                <div style={{ position: "relative" }}>
                  <select style={{ ...S.select, width: 140 }} value={s} onChange={(e) => updateStep(i, e.target.value)}>
                    {Object.entries(USERS).map(([id, u]) => <option key={id} value={id}>{u.name}</option>)}
                  </select>
                </div>
                {i > 0 && (
                  <button style={{ ...S.btn("#ef4444"), padding: "4px 8px", fontSize: 10 }} onClick={() => removeStep(i)}>✕</button>
                )}
              </div>
            ))}
            {newPath.steps.length < 5 && (
              <button style={{ ...S.btn("#374151"), padding: "6px 12px", fontSize: 11 }} onClick={addStep}>+ Add Hop</button>
            )}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <button style={S.btn()} onClick={handleCreatePath}>Create Delegation Path</button>
        </div>
        {msg && <div style={S.alert(msg.type)}>{msg.text}</div>}
      </div>

      {paths.length > 0 && (
        <div style={S.card}>
          <div style={S.cardTitle}>🗺 ACTIVE PATHS</div>
          {paths.map((path) => (
            <div key={path.id} style={{ ...S.recordCard(true), marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 700, color: "#e2e8f0" }}>{path.id} — {path.record}</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <span style={S.badge("#10b981")}>Active until {path.expiry}</span>
                  <button style={{ ...S.btn("#7c3aed"), padding: "4px 12px" }} onClick={() => simulatePath(path)}>▶ Simulate</button>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                {path.steps.map((s, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {i > 0 && <span style={{ color: "#0ea5e9" }}>→</span>}
                    <div style={{
                      padding: "6px 12px", borderRadius: 6,
                      background: simPath?.id === path.id && simStep >= i ? "#0ea5e922" : "#1e3a5f33",
                      border: `1px solid ${simPath?.id === path.id && simStep === i ? "#0ea5e9" : "#1e3a5f"}`,
                      color: USERS[s]?.color || "#c9d4e8", fontSize: 11, fontWeight: 600,
                      transition: "all 0.3s",
                    }}>
                      {simPath?.id === path.id && simStep >= i ? "✓ " : ""}{USERS[s]?.name}
                    </div>
                  </div>
                ))}
              </div>
              {simPath?.id === path.id && simStep >= 0 && (
                <div style={S.alert("info")}>
                  {simStep < path.steps.length - 1
                    ? `🔄 Re-encrypting for ${USERS[path.steps[simStep + 1]]?.name}…`
                    : `✅ Data reached all ${path.steps.length} delegates. Path traversal complete.`}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("search");
  const [currentUser, setCurrentUser] = useState("patient_alice");
  const [records, setRecords] = useState(INITIAL_RECORDS);

  const TABS = [
    { id: "search", label: "🔍 Keyword Search" },
    { id: "pre", label: "🔄 Proxy Re-Encryption" },
    { id: "access", label: "🔐 Access Control" },
    { id: "path", label: "🛤 Path Delegation" },
  ];

  return (
    <div style={S.app}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />

      <div style={S.header}>
        <div style={S.logo}>Σ</div>
        <div>
          <div style={S.title}>E-HEALTH CLOUD — SECURE EHR SYSTEM</div>
          <div style={S.subtitle}>Conjunctive Keyword Search · Proxy Re-Encryption · Access Control · Path Delegation</div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ fontSize: 11, color: "#64748b" }}>Active User:</div>
          <select
            style={{ ...S.select, width: 180, background: "#0d1530" }}
            value={currentUser}
            onChange={(e) => setCurrentUser(e.target.value)}
          >
            {Object.entries(USERS).map(([id, u]) => <option key={id} value={id}>{u.name} ({u.role})</option>)}
          </select>
        </div>
      </div>

      <div style={S.nav}>
        {TABS.map((t) => (
          <button key={t.id} style={S.navBtn(tab === t.id)} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
        <div style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 10, color: "#1e3a5f" }}>|</span>
          <span style={S.badge("#10b981")}>{records.filter((r) => r.encryptedBlob).length}/{records.length} Encrypted</span>
          <span style={S.badge("#a78bfa")}>{records.reduce((a, r) => a + r.delegations.length, 0)} Delegations</span>
        </div>
      </div>

      <div style={S.body}>
        {tab === "search" && <ConjunctiveSearch records={records} currentUser={currentUser} />}
        {tab === "pre" && <ProxyReEncryption records={records} setRecords={setRecords} currentUser={currentUser} />}
        {tab === "access" && <AccessControl records={records} setRecords={setRecords} currentUser={currentUser} />}
        {tab === "path" && <PathDelegation records={records} />}
      </div>
    </div>
  );
}
