import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const API = "https://ticket-webisde-3.onrender.com/api";
const rs = (n) => "Rs " + Number(n).toLocaleString("en-IN");
const EMPTY = { passenger_name: "", mobile: "", from_city: "", to_city: "", travel_date: "", travel_time: "",
  seat_number: "", price: "", payment_method: "Cash", payment_status: "Paid" };

async function api(path, options) {
  const res = await fetch(API + path, { headers: { "Content-Type": "application/json" }, ...options });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw { status: res.status, data };
  return data;
}

function Logo() {
  return (
    <svg width="180" height="44" viewBox="0 0 180 44" role="img" aria-label="Apna Ticket">
      <path d="M2 8h40v9a5 5 0 0 0 0 10v9H2v-9a5 5 0 0 0 0-10z" fill="#f97316" />
      <path d="M29 10v24" stroke="#fff" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M10 22l5 5 9-11" stroke="#fff" strokeWidth="3" fill="none" />
      <text x="50" y="29" fontSize="21" fontWeight="800" fill="currentColor">Apna<tspan fill="#f97316">Ticket</tspan></text>
    </svg>
  );
}

function Table({ rows, actions }) {
  if (!rows.length) return <p className="box">No tickets found.</p>;
  return (
    <div className="box scroll"><table>
      <thead><tr>{["PNR", "Passenger", "Route", "Travel", "Seat", "Price", "Payment"].map((h) => <th key={h}>{h}</th>)}
        {actions && <th>Actions</th>}</tr></thead>
      <tbody>{rows.map((t) => (
        <tr key={t.id}>
          <td><b>{t.pnr}</b></td><td>{t.passenger_name}<br /><small>{t.mobile}</small></td>
          <td>{t.from_city} to {t.to_city}</td><td>{t.travel_date}<br /><small>{t.travel_time.slice(0, 5)}</small></td>
          <td>{t.seat_number}</td><td>{rs(t.price)}</td>
          <td>{t.payment_method} <span className={"tag " + t.payment_status}>{t.payment_status}</span></td>
          {actions && <td className="nowrap">{actions(t)}</td>}
        </tr>))}
      </tbody>
    </table></div>
  );
}

function Dashboard({ onError }) {
  const [d, setD] = useState(null);
  useEffect(() => { api("/dashboard/").then(setD).catch(onError); }, []);
  if (!d) return <p>Loading...</p>;
  const cards = [["Total tickets sold", d.total_tickets], ["Today's tickets", d.today_tickets],
    ["Total earning", rs(d.total_earning)], ["Today's earning", rs(d.today_earning)],
    ["Cash", rs(d.cash)], ["UPI", rs(d.upi)], ["Card", rs(d.card)]];
  return (<>
    <div className="cards">{cards.map(([k, v]) => <div className="card" key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
    <h2>Recent tickets</h2><Table rows={d.recent} />
  </>);
}

function TicketForm({ ticket, onSaved, onError }) {
  const [f, setF] = useState(ticket ? { ...ticket, travel_time: ticket.travel_time.slice(0, 5) } : EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await api(ticket ? `/tickets/${ticket.id}/` : "/tickets/", { method: ticket ? "PUT" : "POST", body: JSON.stringify(f) });
      onSaved(ticket ? "Ticket updated" : "Ticket added");
    } catch (err) {
      if (err.status === 400) setErrors(err.data); else onError(err);
      setBusy(false);
    }
  };
  const field = (name, label, type = "text", options) => (
    <label>{label}
      {options
        ? <select value={f[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })}>{options.map((o) => <option key={o}>{o}</option>)}</select>
        : <input type={type} required value={f[name]} min={type === "number" ? 1 : undefined} onChange={(e) => setF({ ...f, [name]: e.target.value })} />}
      {errors[name] && <em>{errors[name][0]}</em>}
    </label>);
  return (
    <form className="box form" onSubmit={submit}>
      {field("passenger_name", "Passenger name")}{field("mobile", "Mobile number", "tel")}
      {field("from_city", "From city")}{field("to_city", "To city")}
      {field("travel_date", "Travel date", "date")}{field("travel_time", "Travel time", "time")}
      {field("seat_number", "Seat number")}{field("price", "Ticket price (Rs)", "number")}
      {field("payment_method", "Payment method", "", ["Cash", "UPI", "Card"])}
      {field("payment_status", "Payment status", "", ["Paid", "Pending"])}
      <button disabled={busy}>{ticket ? "Update ticket" : "Add ticket"}</button>
    </form>
  );
}

function Tickets({ onEdit, notify, onError }) {
  const [q, setQ] = useState({ search: "", method: "", status: "", date: "", page: 1 });
  const [data, setData] = useState({ count: 0, results: [] });
  const [reload, setReload] = useState(0);
  const [remove, setRemove] = useState(null);
  const [print, setPrint] = useState(null);
  useEffect(() => {
    let stale = false;
    api("/tickets/?" + new URLSearchParams(q))
      .then((d) => !stale && setData(d))
      .catch((e) => { if (stale) return; if (e.status === 404 && q.page > 1) setQ({ ...q, page: q.page - 1 }); else onError(e); });
    return () => { stale = true; };
  }, [q, reload]);
  const set = (k) => (e) => setQ({ ...q, [k]: e.target.value, page: 1 });
  const pages = Math.max(1, Math.ceil(data.count / 10));
  const del = async () => {
    try { await api(`/tickets/${remove.id}/`, { method: "DELETE" }); notify("Ticket deleted"); setReload(reload + 1); }
    catch (e) { onError(e); }
    setRemove(null);
  };
  return (<>
    <div className="filters">
      <input placeholder="Search passenger name" value={q.search} onChange={set("search")} />
      <select value={q.method} onChange={set("method")}><option value="">All methods</option><option>Cash</option><option>UPI</option><option>Card</option></select>
      <select value={q.status} onChange={set("status")}><option value="">All statuses</option><option>Paid</option><option>Pending</option></select>
      <input type="date" aria-label="Travel date" value={q.date} onChange={set("date")} />
      <button className="ghost" onClick={() => setQ({ search: "", method: "", status: "", date: "", page: 1 })}>Clear</button>
    </div>
    <Table rows={data.results} actions={(t) => (<>
      <button className="ghost" onClick={() => onEdit(t)}>Edit</button>
      <button className="danger" onClick={() => setRemove(t)}>Delete</button>
      <button onClick={() => setPrint(t)}>Print</button>
    </>)} />
    <div className="pager">
      <button disabled={q.page === 1} onClick={() => setQ({ ...q, page: q.page - 1 })}>Previous</button>
      {Array.from({ length: pages }, (_, i) => <button key={i} className={q.page === i + 1 ? "" : "ghost"} onClick={() => setQ({ ...q, page: i + 1 })}>{i + 1}</button>)}
      <button disabled={q.page >= pages} onClick={() => setQ({ ...q, page: q.page + 1 })}>Next</button>
    </div>
    {remove && <div className="overlay"><div className="box">
      <p>Delete ticket {remove.pnr} of {remove.passenger_name}?</p>
      <button className="danger" onClick={del}>Delete</button> <button className="ghost" onClick={() => setRemove(null)}>Cancel</button>
    </div></div>}
    {print && createPortal(<div className="overlay printing"><div>
      <div className="ticket">
        <header><Logo /><b>PNR {print.pnr}</b></header>
        <h2>{print.from_city} to {print.to_city}</h2>
        <dl>{[["Passenger", print.passenger_name], ["Date", print.travel_date], ["Time", print.travel_time.slice(0, 5)],
          ["Seat no", print.seat_number], ["Price", rs(print.price)], ["Payment", `${print.payment_method} (${print.payment_status})`]]
          .map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
      <div className="no-print"><button onClick={() => window.print()}>Print ticket</button> <button className="ghost" onClick={() => setPrint(null)}>Close</button></div>
    </div></div>, document.body)}
  </>);
}

export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState("");
  const notify = (m) => { setToast(m); setTimeout(() => setToast(""), 3000); };
  const onError = () => notify("Request failed. Check that Django is running.");
  const go = (p, t = null) => { setEditing(t); setPage(p); };
  return (<>
    <div className="app">
      <aside><Logo /><nav>{["Dashboard", "All Tickets", "Add Ticket"].map((p) =>
        <button key={p} className={page === p ? "active" : ""} onClick={() => go(p)}>{p}</button>)}</nav></aside>
      <main>
        <h1>{editing ? "Edit " + editing.pnr : page}</h1>
        {page === "Dashboard" && <Dashboard onError={onError} />}
        {page === "All Tickets" && <Tickets onEdit={(t) => go("Add Ticket", t)} notify={notify} onError={onError} />}
        {page === "Add Ticket" && <TicketForm key={editing?.id || "new"} ticket={editing} onError={onError}
          onSaved={(m) => { notify(m); go("All Tickets"); }} />}
      </main>
    </div>
    {toast && <div className={toast.startsWith("Request") ? "toast fail" : "toast"} role="status">{toast}</div>}
  </>);
}
