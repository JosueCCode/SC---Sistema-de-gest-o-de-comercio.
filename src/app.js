(function () {
  const STORAGE_KEY = "buffetos.prealpha.v1";
  const SESSION_KEY = "buffetos.session.v1";
  const SESSION_MINUTES = 45;

  const roles = {
    CF: {
      label: "CF - Chefe/Dono",
      description: "Controle total do sistema",
      permissions: [
        "manage_users",
        "approve_users",
        "block_users",
        "edit_permissions",
        "view_audit",
        "view_all_panels",
        "critical_values",
      ],
    },
    ADMIN: {
      label: "Admin/Gestor",
      description: "Administra festas, agenda, equipe e estoque",
      permissions: ["manage_events", "manage_staff", "manage_schedule", "manage_inventory"],
    },
    FREELANCER: {
      label: "Freelancer",
      description: "Acompanha agenda, disponibilidade, ponto e valores",
      permissions: ["view_own_calendar", "confirm_availability", "clock_in", "view_payments"],
    },
  };

  const defaultPermissions = [
    ["manage_users", "Editar usuarios"],
    ["approve_users", "Aprovar usuarios"],
    ["block_users", "Bloquear usuarios"],
    ["edit_permissions", "Alterar permissoes"],
    ["view_audit", "Ver auditoria"],
    ["view_all_panels", "Acessar todos os paineis"],
    ["critical_values", "Controlar valores criticos"],
    ["manage_events", "Administrar festas"],
    ["manage_staff", "Organizar equipe"],
    ["manage_schedule", "Controlar agenda"],
    ["manage_inventory", "Controlar estoque"],
    ["view_own_calendar", "Ver calendario proprio"],
    ["confirm_availability", "Confirmar disponibilidade"],
    ["clock_in", "Bater ponto"],
    ["view_payments", "Ver valores a receber"],
  ];

  const state = {
    db: loadDb(),
    session: loadSession(),
    authView: "login",
    selectedUserId: null,
  };

  function nowIso() {
    return new Date().toISOString();
  }

  function generateId(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
  }

  function hashPassword(password) {
    let hash = 5381;
    for (let i = 0; i < password.length; i += 1) {
      hash = (hash * 33) ^ password.charCodeAt(i);
    }
    return (hash >>> 0).toString(16);
  }

  function loadDb() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);

    const cfId = generateId("usr");
    const createdAt = nowIso();
    const db = {
      users: [
        {
          id: cfId,
          name: "Chefe Principal",
          email: "cf@buffet.local",
          phone: "(00) 00000-0000",
          role: "CF",
          status: "active",
          emailConfirmed: true,
          passwordHash: hashPassword("admin123"),
          permissions: [...roles.CF.permissions],
          createdAt,
          updatedAt: createdAt,
          lastLoginAt: null,
        },
      ],
      auditLogs: [
        {
          id: generateId("log"),
          createdAt,
          actor: "Sistema",
          action: "Ambiente Pré-Alpha iniciado com perfil CF.",
        },
      ],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return db;
  }

  function saveDb() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
  }

  function loadSession() {
    const stored = localStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    const session = JSON.parse(stored);
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  }

  function saveSession(userId) {
    const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60 * 1000).toISOString();
    state.session = { userId, expiresAt };
    localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
  }

  function endSession() {
    state.session = null;
    state.selectedUserId = null;
    localStorage.removeItem(SESSION_KEY);
    render();
  }

  function currentUser() {
    if (!state.session) return null;
    return state.db.users.find((user) => user.id === state.session.userId) || null;
  }

  function can(permission) {
    const user = currentUser();
    return Boolean(user && user.permissions.includes(permission));
  }

  function logAction(actor, action) {
    state.db.auditLogs.unshift({
      id: generateId("log"),
      createdAt: nowIso(),
      actor,
      action,
    });
    state.db.auditLogs = state.db.auditLogs.slice(0, 80);
    saveDb();
  }

  function formatDate(value) {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(value));
  }

  function userStatusLabel(user) {
    if (user.status === "blocked") return "Bloqueado";
    if (user.status === "pending") return "Pendente";
    return "Ativo";
  }

  function sanitize(text) {
    return String(text || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function authShell(content) {
    return `
      <section class="auth-layout">
        <div class="brand-panel">
          <div class="brand-mark">B</div>
          <h1>BuffetOS</h1>
          <p>Pré-Alpha da base de autenticação, perfis e permissões.</p>
          <div class="seed-box">
            <span>Acesso CF inicial</span>
            <strong>cf@buffet.local</strong>
            <strong>admin123</strong>
          </div>
        </div>
        <div class="auth-card">${content}</div>
      </section>
    `;
  }

  function renderAuth() {
    if (state.authView === "register") {
      return authShell(`
        <div class="auth-tabs">
          <button data-view="login">Entrar</button>
          <button class="active" data-view="register">Cadastrar</button>
        </div>
        <h2>Criar conta</h2>
        <form data-action="register" class="form-stack">
          <label>Nome<input name="name" required autocomplete="name" /></label>
          <label>Email<input name="email" type="email" required autocomplete="email" /></label>
          <label>Telefone<input name="phone" autocomplete="tel" /></label>
          <label>Perfil solicitado
            <select name="role" required>
              <option value="ADMIN">Admin/Gestor</option>
              <option value="FREELANCER">Freelancer</option>
            </select>
          </label>
          <label>Senha<input name="password" type="password" minlength="6" required autocomplete="new-password" /></label>
          <button class="primary" type="submit">Enviar para aprovação</button>
        </form>
        <p class="fine-print">A conta nasce com email confirmado em modo Pré-Alpha, mas ainda precisa de aprovação do CF.</p>
      `);
    }

    if (state.authView === "recover") {
      return authShell(`
        <button class="ghost back-button" data-view="login">Voltar</button>
        <h2>Recuperar senha</h2>
        <form data-action="recover" class="form-stack">
          <label>Email<input name="email" type="email" required autocomplete="email" /></label>
          <label>Nova senha<input name="password" type="password" minlength="6" required autocomplete="new-password" /></label>
          <button class="primary" type="submit">Atualizar senha</button>
        </form>
        <p class="fine-print">Na Pré-Alpha, a recuperação simula o link de email para acelerar os testes.</p>
      `);
    }

    return authShell(`
      <div class="auth-tabs">
        <button class="active" data-view="login">Entrar</button>
        <button data-view="register">Cadastrar</button>
      </div>
      <h2>Acessar sistema</h2>
      <form data-action="login" class="form-stack">
        <label>Email<input name="email" type="email" required autocomplete="email" /></label>
        <label>Senha<input name="password" type="password" required autocomplete="current-password" /></label>
        <button class="primary" type="submit">Entrar</button>
      </form>
      <button class="text-button" data-view="recover">Esqueci minha senha</button>
    `);
  }

  function dashboardCards(user) {
    const active = state.db.users.filter((item) => item.status === "active").length;
    const pending = state.db.users.filter((item) => item.status === "pending").length;
    const blocked = state.db.users.filter((item) => item.status === "blocked").length;

    const cards = [
      ["Perfil atual", roles[user.role].label],
      ["Usuarios ativos", active],
      ["Aguardando aprovação", pending],
      ["Bloqueados", blocked],
    ];

    return cards
      .map(([label, value]) => `<article class="metric"><span>${label}</span><strong>${value}</strong></article>`)
      .join("");
  }

  function renderUserTable() {
    if (!can("manage_users") && !can("approve_users")) return "";

    const rows = state.db.users
      .map(
        (user) => `
          <tr class="${state.selectedUserId === user.id ? "selected" : ""}">
            <td>
              <button class="table-link" data-select-user="${user.id}">
                ${sanitize(user.name)}
                <span>${sanitize(user.email)}</span>
              </button>
            </td>
            <td>${roles[user.role].label}</td>
            <td><span class="status ${user.status}">${userStatusLabel(user)}</span></td>
            <td>${user.emailConfirmed ? "Confirmado" : "Pendente"}</td>
          </tr>
        `
      )
      .join("");

    return `
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>Usuários</h2>
            <p>Aprovação, bloqueio e edição de permissões.</p>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Perfil</th>
                <th>Status</th>
                <th>Email</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderUserEditor() {
    if (!state.selectedUserId || !can("manage_users")) return "";
    const user = state.db.users.find((item) => item.id === state.selectedUserId);
    if (!user) return "";
    const isCfTarget = user.role === "CF";
    const isCurrent = user.id === currentUser().id;

    const permissionInputs = defaultPermissions
      .map(([key, label]) => {
        const checked = user.permissions.includes(key) ? "checked" : "";
        const disabled = can("edit_permissions") && !isCfTarget ? "" : "disabled";
        return `<label class="check-row"><input type="checkbox" name="permissions" value="${key}" ${checked} ${disabled} />${label}</label>`;
      })
      .join("");

    return `
      <aside class="panel detail-panel">
        <div class="panel-heading">
          <div>
            <h2>${sanitize(user.name)}</h2>
            <p>${sanitize(user.email)}</p>
          </div>
          <button class="icon-button" data-close-editor aria-label="Fechar">×</button>
        </div>
        <form data-action="update-user" data-user-id="${user.id}" class="form-stack">
          <label>Perfil
            <select name="role" ${isCfTarget ? "disabled" : ""}>
              <option value="ADMIN" ${user.role === "ADMIN" ? "selected" : ""}>Admin/Gestor</option>
              <option value="FREELANCER" ${user.role === "FREELANCER" ? "selected" : ""}>Freelancer</option>
              <option value="CF" ${user.role === "CF" ? "selected" : ""}>CF - Chefe/Dono</option>
            </select>
          </label>
          <div class="button-row">
            ${
              can("approve_users") && user.status === "pending"
                ? `<button type="button" class="success" data-approve="${user.id}">Aprovar</button>`
                : ""
            }
            ${
              can("block_users") && !isCurrent && user.status !== "blocked"
                ? `<button type="button" class="danger" data-block="${user.id}">Bloquear</button>`
                : ""
            }
            ${
              can("block_users") && user.status === "blocked"
                ? `<button type="button" class="secondary" data-unblock="${user.id}">Desbloquear</button>`
                : ""
            }
          </div>
          <div class="permissions-grid">${permissionInputs}</div>
          ${can("edit_permissions") && !isCfTarget ? `<button class="primary" type="submit">Salvar permissões</button>` : ""}
        </form>
      </aside>
    `;
  }

  function renderProfilePanel(user) {
    const permissionList = user.permissions
      .map((permission) => defaultPermissions.find(([key]) => key === permission)?.[1] || permission)
      .map((label) => `<li>${label}</li>`)
      .join("");

    return `
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>Meu acesso</h2>
            <p>${roles[user.role].description}</p>
          </div>
        </div>
        <div class="profile-grid">
          <div><span>Nome</span><strong>${sanitize(user.name)}</strong></div>
          <div><span>Email</span><strong>${sanitize(user.email)}</strong></div>
          <div><span>Sessão expira</span><strong>${formatDate(state.session.expiresAt)}</strong></div>
        </div>
        <ul class="permission-list">${permissionList}</ul>
      </section>
    `;
  }

  function renderAudit() {
    if (!can("view_audit")) return "";
    const rows = state.db.auditLogs
      .slice(0, 12)
      .map(
        (log) => `
          <li>
            <span>${formatDate(log.createdAt)}</span>
            <strong>${sanitize(log.actor)}</strong>
            <p>${sanitize(log.action)}</p>
          </li>
        `
      )
      .join("");

    return `
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>Auditoria</h2>
            <p>Últimos eventos importantes da base.</p>
          </div>
        </div>
        <ol class="audit-list">${rows}</ol>
      </section>
    `;
  }

  function renderRolePreview() {
    return Object.entries(roles)
      .map(
        ([role, info]) => `
          <article class="role-card">
            <span>${role}</span>
            <strong>${info.label}</strong>
            <p>${info.description}</p>
          </article>
        `
      )
      .join("");
  }

  function renderApp() {
    const user = currentUser();
    if (!user) return renderAuth();

    return `
      <section class="app-shell">
        <header class="topbar">
          <div>
            <span class="eyebrow">BuffetOS Pré-Alpha</span>
            <h1>Base do sistema</h1>
          </div>
          <div class="account-chip">
            <span>${roles[user.role].label}</span>
            <strong>${sanitize(user.name)}</strong>
            <button data-action="logout">Sair</button>
          </div>
        </header>
        <section class="metrics">${dashboardCards(user)}</section>
        <section class="content-grid">
          <div class="main-column">
            ${renderProfilePanel(user)}
            <section class="role-strip">${renderRolePreview()}</section>
            ${renderUserTable()}
            ${renderAudit()}
          </div>
          ${renderUserEditor()}
        </section>
      </section>
    `;
  }

  function toast(message, type) {
    const existing = document.querySelector(".toast");
    if (existing) existing.remove();
    const element = document.createElement("div");
    element.className = `toast ${type || ""}`;
    element.textContent = message;
    document.body.appendChild(element);
    setTimeout(() => element.remove(), 3200);
  }

  function handleLogin(form) {
    const email = form.email.value.trim().toLowerCase();
    const passwordHash = hashPassword(form.password.value);
    const user = state.db.users.find((item) => item.email === email);

    if (!user || user.passwordHash !== passwordHash) {
      toast("Email ou senha inválidos.", "error");
      return;
    }
    if (!user.emailConfirmed) {
      toast("Confirme o email antes de entrar.", "error");
      return;
    }
    if (user.status === "pending") {
      toast("Conta aguardando aprovação do CF.", "error");
      return;
    }
    if (user.status === "blocked") {
      toast("Conta bloqueada. Fale com o CF.", "error");
      return;
    }

    user.lastLoginAt = nowIso();
    user.updatedAt = nowIso();
    saveDb();
    saveSession(user.id);
    logAction(user.name, "Entrou no sistema.");
    render();
  }

  function handleRegister(form) {
    const email = form.email.value.trim().toLowerCase();
    if (state.db.users.some((user) => user.email === email)) {
      toast("Este email já está cadastrado.", "error");
      return;
    }

    const role = form.role.value;
    const createdAt = nowIso();
    const user = {
      id: generateId("usr"),
      name: form.name.value.trim(),
      email,
      phone: form.phone.value.trim(),
      role,
      status: "pending",
      emailConfirmed: true,
      passwordHash: hashPassword(form.password.value),
      permissions: [...roles[role].permissions],
      createdAt,
      updatedAt: createdAt,
      lastLoginAt: null,
    };
    state.db.users.push(user);
    saveDb();
    logAction(user.name, `Solicitou acesso como ${roles[role].label}.`);
    state.authView = "login";
    render();
    toast("Cadastro enviado. Entre com o CF para aprovar.", "success");
  }

  function handleRecover(form) {
    const email = form.email.value.trim().toLowerCase();
    const user = state.db.users.find((item) => item.email === email);
    if (!user) {
      toast("Email não encontrado.", "error");
      return;
    }
    user.passwordHash = hashPassword(form.password.value);
    user.updatedAt = nowIso();
    saveDb();
    logAction(user.name, "Atualizou a senha via recuperação Pré-Alpha.");
    state.authView = "login";
    render();
    toast("Senha atualizada.", "success");
  }

  function handleUpdateUser(form) {
    const actor = currentUser();
    const user = state.db.users.find((item) => item.id === form.dataset.userId);
    if (!actor || !user || user.role === "CF" || !can("edit_permissions")) return;

    const permissions = Array.from(form.querySelectorAll("input[name='permissions']:checked")).map((item) => item.value);
    user.role = form.role.value;
    user.permissions = permissions;
    user.updatedAt = nowIso();
    saveDb();
    logAction(actor.name, `Atualizou permissões de ${user.name}.`);
    render();
    toast("Permissões salvas.", "success");
  }

  function mutateUser(userId, mutation, message) {
    const actor = currentUser();
    const user = state.db.users.find((item) => item.id === userId);
    if (!actor || !user) return;
    mutation(user);
    user.updatedAt = nowIso();
    saveDb();
    logAction(actor.name, message(user));
    render();
    toast("Usuário atualizado.", "success");
  }

  function handleClick(event) {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) {
      state.authView = viewButton.dataset.view;
      render();
      return;
    }

    const logout = event.target.closest("[data-action='logout']");
    if (logout) {
      const user = currentUser();
      if (user) logAction(user.name, "Saiu do sistema.");
      endSession();
      return;
    }

    const select = event.target.closest("[data-select-user]");
    if (select) {
      state.selectedUserId = select.dataset.selectUser;
      render();
      return;
    }

    if (event.target.closest("[data-close-editor]")) {
      state.selectedUserId = null;
      render();
      return;
    }

    const approve = event.target.closest("[data-approve]");
    if (approve && can("approve_users")) {
      mutateUser(
        approve.dataset.approve,
        (user) => {
          user.status = "active";
        },
        (user) => `Aprovou o usuário ${user.name}.`
      );
      return;
    }

    const block = event.target.closest("[data-block]");
    if (block && can("block_users")) {
      mutateUser(
        block.dataset.block,
        (user) => {
          user.status = "blocked";
        },
        (user) => `Bloqueou o usuário ${user.name}.`
      );
      return;
    }

    const unblock = event.target.closest("[data-unblock]");
    if (unblock && can("block_users")) {
      mutateUser(
        unblock.dataset.unblock,
        (user) => {
          user.status = "active";
        },
        (user) => `Desbloqueou o usuário ${user.name}.`
      );
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const action = form.dataset.action;
    if (action === "login") handleLogin(form);
    if (action === "register") handleRegister(form);
    if (action === "recover") handleRecover(form);
    if (action === "update-user") handleUpdateUser(form);
  }

  function render() {
    state.session = loadSession();
    document.getElementById("app").innerHTML = renderApp();
  }

  document.addEventListener("click", handleClick);
  document.addEventListener("submit", handleSubmit);
  render();
})();
