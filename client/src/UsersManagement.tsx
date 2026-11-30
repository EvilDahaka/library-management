
import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import {
  Plus,
  RefreshCw,
  Users,
  Save,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

type User = {
  id: number;
  fullName: string;
  email: string;
  role: "ADMIN" | "LIBRARIAN";
  createdAt: string;
};

export default function UsersManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [roleChanges, setRoleChanges] = useState<
    Record<number, "ADMIN" | "LIBRARIAN">
  >({});

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingRole, setUpdatingRole] = useState<number | null>(null);

  async function loadUsers() {
    setLoading(true);
    setError("");

    try {
      const response = await axios.get(`${API}/users`);
      const loadedUsers: User[] = Array.isArray(response.data)
        ? response.data
        : [];

      setUsers(loadedUsers);

      const changes: Record<number, "ADMIN" | "LIBRARIAN"> = {};

      loadedUsers.forEach((user) => {
        changes[user.id] = user.role;
      });

      setRoleChanges(changes);
    } catch (err) {
      const text = axios.isAxiosError(err)
        ? err.response?.data?.message
        : null;

      setError(text || "Не вдалося завантажити користувачів.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);

    try {
      await axios.post(`${API}/users`, {
        fullName,
        email,
        password,
      });

      setFullName("");
      setEmail("");
      setPassword("");

      setMessage("Обліковий запис бібліотекаря створено.");
      await loadUsers();
    } catch (err) {
      const text = axios.isAxiosError(err)
        ? err.response?.data?.message
        : null;

      setError(text || "Не вдалося створити обліковий запис.");
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(user: User) {
    const newRole = roleChanges[user.id];

    if (!newRole || newRole === user.role) {
      return;
    }

    setError("");
    setMessage("");
    setUpdatingRole(user.id);

    try {
      const response = await axios.put(
        `${API}/users/${user.id}/role`,
        { role: newRole },
      );

      setMessage(response.data.message || "Роль користувача змінено.");

      await loadUsers();
    } catch (err) {
      const text = axios.isAxiosError(err)
        ? err.response?.data?.message
        : null;

      setError(text || "Не вдалося змінити роль користувача.");

      setRoleChanges((previous) => ({
        ...previous,
        [user.id]: user.role,
      }));
    } finally {
      setUpdatingRole(null);
    }
  }

  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Користувачі системи</h2>
          <p>
            Створення облікових записів та керування ролями користувачів
          </p>
        </div>

        <button
          className="button-secondary"
          onClick={() => void loadUsers()}
          disabled={loading}
        >
          <RefreshCw size={16} /> Оновити
        </button>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {message && <div className="form-hint">{message}</div>}

      <form className="form-panel" onSubmit={createUser}>
        <div className="form-heading">
          <h3>
            <Plus size={18} /> Новий бібліотекар
          </h3>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>ПІБ *</span>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Email *</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Пароль (не менше 8 символів) *</span>
            <input
              required
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        </div>

        <div className="form-actions">
          <button
            className="button-primary"
            type="submit"
            disabled={saving}
          >
            {saving ? "Створення..." : "Створити бібліотекаря"}
          </button>
        </div>
      </form>

      <div className="table-panel">
        <div className="form-heading">
          <h3>
            <Users size={18} /> Облікові записи
          </h3>
        </div>

        {loading ? (
          <div className="empty-state">Завантаження...</div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            Користувачів не знайдено
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>ПІБ</th>
                  <th>Email</th>
                  <th>Роль</th>
                  <th>Створено</th>
                  <th>Дія</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => {
                  const changed =
                    roleChanges[user.id] !== user.role;

                  return (
                    <tr key={user.id}>
                      <td>{user.id}</td>
                      <td>{user.fullName}</td>
                      <td>{user.email}</td>

                      <td>
                        <select
                          value={roleChanges[user.id] || user.role}
                          onChange={(event) =>
                            setRoleChanges((previous) => ({
                              ...previous,
                              [user.id]: event.target.value as
                                | "ADMIN"
                                | "LIBRARIAN",
                            }))
                          }
                          disabled={updatingRole === user.id}
                        >
                          <option value="LIBRARIAN">
                            Бібліотекар
                          </option>
                          <option value="ADMIN">
                            Адміністратор
                          </option>
                        </select>
                      </td>

                      <td>
                        {new Date(user.createdAt).toLocaleDateString(
                          "uk-UA",
                        )}
                      </td>

                      <td>
                        <button
                          className="button-secondary"
                          disabled={!changed || updatingRole !== null}
                          onClick={() => void changeRole(user)}
                          title="Зберегти зміну ролі"
                        >
                          <Save size={15} />
                          {updatingRole === user.id
                            ? "Збереження..."
                            : "Зберегти"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
