import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Signup() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "user",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setError("");
  };

  const submit = async () => {
    if (!form.name || !form.email || !form.password)
      return setError("Fill in every field");
    if (form.password.length < 8) return setError("Use at least 8 characters");
    setBusy(true);
    setError("");
    try {
      await register(form.name, form.email, form.password, form.role);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="card">
        <p className="h1">Create account</p>
        <p className="dim" style={{ marginTop: 0, marginBottom: 18 }}>
          The first account on a fresh database becomes the admin.
        </p>

        {error && <p className="error">{error}</p>}

        <div className="field">
          <label htmlFor="n">Full name</label>
          <input
            id="n"
            value={form.name}
            onChange={set("name")}
            placeholder="Arun Sharma"
          />
        </div>
        <div className="field">
          <label htmlFor="e">Email</label>
          <input
            id="e"
            type="email"
            value={form.email}
            onChange={set("email")}
            placeholder="name@company.com"
          />
        </div>
        <div className="field">
          <label htmlFor="p">Password</label>
          <input
            id="p"
            type="password"
            value={form.password}
            onChange={set("password")}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="At least 8 characters"
          />
        </div>
        <div className="field">
          <label htmlFor="r">Role</label>
          <select id="r" value={form.role} onChange={set("role")}>
            <option value="user">User — sees only their own splits</option>
            <option value="admin">Admin — sees all users and splits</option>
          </select>
        </div>
        <button className="primary full" onClick={submit} disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </button>
        <p className="dim" style={{ textAlign: "center", marginBottom: 0 }}>
          Already have one?{" "}
          <Link to="/login" style={{ color: "var(--accent)" }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
