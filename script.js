
/* =========================================
   AGENT TRIO - EVENT PLANNER
   HTML + CSS + Vanilla JavaScript
========================================= */

const STORAGE_KEY = "agentTrioWorkspace";

const defaultData = {
    events: [],
    guests: [],
    tasks: [],
    settings: {
        name: "Event Planner",
        currency: "INR"
    }
};

let data = loadData();
let currentPlan = null;
let workflowTimers = [];

const budgetCategories = [
    { name: "Venue", percentage: 25 },
    { name: "Food & Catering", percentage: 25 },
    { name: "Decoration", percentage: 12 },
    { name: "Entertainment", percentage: 12 },
    { name: "Marketing", percentage: 8 },
    { name: "Equipment", percentage: 8 },
    { name: "Other", percentage: 10 }
];

const suggestedTasks = [
    { name: "Finalize event requirements", priority: "High" },
    { name: "Research and confirm venue", priority: "High" },
    { name: "Prepare guest list", priority: "Medium" },
    { name: "Plan food and refreshments", priority: "Medium" },
    { name: "Arrange decoration and equipment", priority: "Medium" },
    { name: "Confirm event schedule", priority: "High" },
    { name: "Prepare backup arrangements", priority: "Low" }
];

const suggestedRisks = [
    {
        title: "Venue availability",
        description: "The preferred venue may not be available on the selected date. Confirm the booking and keep an alternative venue in mind.",
        level: "Medium"
    },
    {
        title: "Budget changes",
        description: "Prices and additional requirements may increase the total cost. Keep a contingency amount available.",
        level: "Medium"
    },
    {
        title: "Guest attendance",
        description: "Actual attendance may differ from the expected guest count. Confirm attendance before final arrangements.",
        level: "Low"
    },
    {
        title: "Weather considerations",
        description: "Outdoor events may be affected by weather. Consider an indoor alternative where relevant.",
        level: "Medium"
    },
    {
        title: "Schedule delays",
        description: "Activities may take longer than expected. Add reasonable gaps between important activities.",
        level: "Low"
    },
    {
        title: "Equipment and technical needs",
        description: "Sound, lighting or presentation equipment may not work as expected. Test equipment and identify backup support.",
        level: "Medium"
    }
];

/* ---------- STORAGE ---------- */

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) {
            return structuredClone(defaultData);
        }

        const parsed = JSON.parse(saved);

        return {
            ...structuredClone(defaultData),
            ...parsed,
            settings: {
                ...defaultData.settings,
                ...(parsed.settings || {})
            },
            events: Array.isArray(parsed.events) ? parsed.events : [],
            guests: Array.isArray(parsed.guests) ? parsed.guests : [],
            tasks: Array.isArray(parsed.tasks) ? parsed.tasks : []
        };
    } catch (error) {
        console.error("Could not load saved data:", error);
        return structuredClone(defaultData);
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function createId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------- NOTIFICATIONS ---------- */

let toastTimer;

function showToast(message) {
    const toast = document.getElementById("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}

/* ---------- CURRENCY ---------- */

function currencySymbol() {
    const currency = data.settings.currency;

    if (currency === "USD") return "$";
    if (currency === "EUR") return "€";

    return "₹";
}

function formatMoney(amount) {
    return currencySymbol() + Number(amount || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 0
    });
}

/* ---------- NAVIGATION ---------- */

const pages = document.querySelectorAll(".page");
const navButtons = document.querySelectorAll("[data-page]");
const breadcrumbPage = document.getElementById("breadcrumbPage");

function openPage(pageName) {
    const target = document.getElementById("page-" + pageName);

    if (!target) return;

    pages.forEach(page => page.classList.remove("active"));
    target.classList.add("active");

    document.querySelectorAll(".nav-link[data-page]").forEach(button => {
        button.classList.toggle("active", button.dataset.page === pageName);
    });

    const activeButton = document.querySelector(
        `.nav-link[data-page="${pageName}"]`
    );

    breadcrumbPage.textContent = activeButton
        ? activeButton.textContent.trim()
        : pageName.charAt(0).toUpperCase() + pageName.slice(1);

    closeMobileMenu();

    window.scrollTo({ top: 0, behavior: "smooth" });

    if (pageName === "dashboard") renderDashboard();
    if (pageName === "saved") renderSavedEvents();
    if (pageName === "tasks") renderTasks();
    if (pageName === "guests") renderGuests();
    if (pageName === "budget") renderBudget();
    if (pageName === "schedule") renderSchedule();
    if (pageName === "risks") renderRisks();
    if (pageName === "settings") loadSettings();
}

navButtons.forEach(button => {
    button.addEventListener("click", () => {
        openPage(button.dataset.page);
    });
});

/* ---------- MOBILE MENU ---------- */

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("mobileOverlay");

function openMobileMenu() {
    sidebar.classList.add("open");
    overlay.classList.add("show");
}

function closeMobileMenu() {
    sidebar.classList.remove("open");
    overlay.classList.remove("show");
}

document.getElementById("menuToggle").addEventListener("click", openMobileMenu);
document.getElementById("closeSidebar").addEventListener("click", closeMobileMenu);
overlay.addEventListener("click", closeMobileMenu);

document.getElementById("topCreate").addEventListener("click", () => {
    openPage("builder");
});

/* ---------- EVENT PLANNING ---------- */

function buildBudget(budget) {
    let remaining = Number(budget);
    const result = [];

    budgetCategories.forEach((category, index) => {
        let amount;

        if (index === budgetCategories.length - 1) {
            amount = remaining;
        } else {
            amount = Math.round(Number(budget) * category.percentage / 100);
            remaining -= amount;
        }

        result.push({
            name: category.name,
            percentage: category.percentage,
            amount: Math.max(0, amount)
        });
    });

    return result;
}

function buildSchedule(event) {
    const activities = [
        ["09:00 AM", "Final preparations", "Check the venue, equipment and arrangements."],
        ["10:00 AM", "Guest arrival", "Welcome guests and help them settle in."],
        ["11:00 AM", "Opening session", "Begin the event with an introduction."],
        ["12:00 PM", "Main activities", "Conduct the primary event activities."],
        ["01:00 PM", "Food and refreshments", "Allow time for lunch or refreshments."],
        ["02:00 PM", "Interactive session", "Continue with planned activities and engagement."],
        ["04:00 PM", "Closing session", "Conclude the event and thank participants."]
    ];

    if (event.duration === "Half day") {
        return activities.slice(0, 4);
    }

    return activities;
}

function createEventPlan(formValues) {
    const event = {
        id: createId(),
        name: formValues.name,
        type: formValues.type,
        date: formValues.date,
        location: formValues.location,
        duration: formValues.duration,
        guests: formValues.guests,
        budget: formValues.budget,
        preferences: formValues.preferences,
        createdAt: new Date().toISOString(),
        budgetBreakdown: buildBudget(formValues.budget),
        schedule: [],
        risks: suggestedRisks.map(risk => ({ ...risk }))
    };

    event.schedule = buildSchedule(event);

    return event;
}

function addSuggestedTasks(eventId) {
    suggestedTasks.forEach(task => {
        data.tasks.push({
            id: createId(),
            eventId,
            name: task.name,
            priority: task.priority,
            completed: false
        });
    });
}

document.getElementById("eventForm").addEventListener("submit", function (event) {
    event.preventDefault();

    const formValues = {
        name: document.getElementById("eventName").value.trim(),
        type: document.getElementById("eventType").value,
        date: document.getElementById("eventDate").value,
        location: document.getElementById("eventLocation").value.trim(),
        duration: document.getElementById("eventDuration").value,
        guests: Number(document.getElementById("eventGuests").value),
        budget: Number(document.getElementById("eventBudget").value),
        preferences: document.getElementById("eventPreferences").value.trim()
    };

    if (
        !formValues.name ||
        !formValues.type ||
        !formValues.date ||
        !formValues.location ||
        formValues.guests < 1 ||
        formValues.budget < 1
    ) {
        showToast("Please complete all required fields.");
        return;
    }

    const selectedDate = new Date(formValues.date + "T00:00:00");

    if (selectedDate < new Date(new Date().toDateString())) {
        showToast("Please choose today or a future date.");
        return;
    }

    const newEvent = createEventPlan(formValues);

    data.events.unshift(newEvent);
    addSuggestedTasks(newEvent.id);

    currentPlan = newEvent;

    saveData();
    refreshAll();

    this.reset();

    showToast("Your event plan has been created!");

    openPage("saved");
});

/* ---------- COMMAND CENTER WORKFLOW ---------- */

const agents = [
    {
        name: "Mastermind",
        description: "Organizing the event strategy and planning structure."
    },
    {
        name: "Workhorse",
        description: "Preparing the task list, schedule and resources."
    },
    {
        name: "Devil's Advocate",
        description: "Reviewing possible challenges and planning considerations."
    }
];

function clearWorkflowTimers() {
    workflowTimers.forEach(timer => clearTimeout(timer));
    workflowTimers = [];
}

function renderWorkflowSteps(activeIndex = -1, completed = false) {
    const container = document.getElementById("workflowSteps");

    container.innerHTML = agents.map((agent, index) => {
        let state = "Waiting";

        if (index < activeIndex || completed) state = "Completed";
        if (index === activeIndex && !completed) state = "Working...";

        return `
            <div class="workflow-step">
                <div class="step-number">${index + 1}</div>
                <div>
                    <strong>${agent.name}</strong>
                    <small>${agent.description}</small>
                </div>
                <span class="step-state ${state === "Completed" ? "done" : ""}">
                    ${state}
                </span>
            </div>
        `;
    }).join("");
}

function startWorkflow(idea) {
    clearWorkflowTimers();

    const workflow = document.getElementById("commandWorkflow");
    const status = document.getElementById("workflowStatus");
    const result = document.getElementById("workflowResult");

    workflow.classList.remove("hidden");
    result.innerHTML = "";
    status.textContent = "IN PROGRESS";

    let step = 0;

    renderWorkflowSteps(0);

    function runNextStep() {
        if (step >= agents.length) {
            status.textContent = "COMPLETED";
            renderWorkflowSteps(-1, true);

            result.innerHTML = `
                <strong>✓ Demonstration workflow completed.</strong><br>
                Your idea has passed through the three-agent demonstration.
                Use Event Builder to create a detailed, saved event plan.
                <br><br>
                <span>Idea received: ${escapeHTML(idea)}</span>
            `;

            showToast("Three-agent workflow completed.");
            return;
        }

        renderWorkflowSteps(step);

        const timer = setTimeout(() => {
            step++;
            runNextStep();
        }, 1100);

        workflowTimers.push(timer);
    }

    runNextStep();

    workflow.scrollIntoView({ behavior: "smooth", block: "start" });
}

document.getElementById("commandStart").addEventListener("click", () => {
    const idea = document.getElementById("commandIdea").value.trim();

    if (idea.length < 5) {
        showToast("Please describe your event idea first.");
        return;
    }

    startWorkflow(idea);
});

/* ---------- DASHBOARD ---------- */

function renderDashboard() {
    const totalBudget = data.events.reduce((sum, event) => sum + Number(event.budget), 0);
    const completedTasks = data.tasks.filter(task => task.completed).length;
    const taskPercentage = data.tasks.length
        ? Math.round(completedTasks / data.tasks.length * 100)
        : 0;

    const guestCount = data.events.reduce((sum, event) => sum + Number(event.guests), 0);

    document.getElementById("statEvents").textContent = data.events.length;
    document.getElementById("statTasks").textContent = taskPercentage + "%";
    document.getElementById("statTaskCaption").textContent =
        completedTasks + " of " + data.tasks.length + " tasks completed";
    document.getElementById("statGuests").textContent = guestCount.toLocaleString("en-IN");
    document.getElementById("statBudget").textContent = formatMoney(totalBudget);

    const container = document.getElementById("dashboardEvents");

    if (!data.events.length) {
        container.className = "event-list empty-state";
        container.innerHTML = `
            <div class="empty-icon">▦</div>
            <strong>Your workspace is ready</strong>
            <p>Create your first event to see it here.</p>
            <button class="outline-button" data-page="builder">Create an event</button>
        `;

        container.querySelector("[data-page]").addEventListener("click", () => openPage("builder"));
        return;
    }

    container.className = "event-list";

    container.innerHTML = data.events.slice(0, 4).map(event => {
        const date = new Date(event.date + "T00:00:00");

        return `
            <div class="event-row">
                <div class="event-date">
                    <span>${date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</span>
                </div>
                <div class="event-row-info">
                    <strong>${escapeHTML(event.name)}</strong>
                    <small>${escapeHTML(event.type)} · ${escapeHTML(event.location)}</small>
                </div>
                <span class="event-budget">${formatMoney(event.budget)}</span>
            </div>
        `;
    }).join("");
}

/* ---------- EVENT SELECTORS ---------- */

function populateEventSelectors() {
    const selectors = [
        "scheduleEventSelect",
        "budgetEventSelect",
        "riskEventSelect",
        "guestEvent",
        "taskEvent"
    ];

    selectors.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;

        const previousValue = select.value;

        const defaultText = id === "scheduleEventSelect" ||
            id === "budgetEventSelect" ||
            id === "riskEventSelect"
            ? "Choose event"
            : "Choose event";

        select.innerHTML = `<option value="">${defaultText}</option>` +
            data.events.map(event => `
                <option value="${escapeHTML(event.id)}">${escapeHTML(event.name)}</option>
            `).join("");

        if (data.events.some(event => event.id === previousValue)) {
            select.value = previousValue;
        }
    });
}

function getSelectedEvent(selectId) {
    const id = document.getElementById(selectId).value;
    return data.events.find(event => event.id === id);
}

/* ---------- SCHEDULE ---------- */

function renderSchedule() {
    const event = getSelectedEvent("scheduleEventSelect");
    const content = document.getElementById("scheduleContent");
    const title = document.getElementById("scheduleEventName");

    if (!event) {
        title.textContent = "Select an event to view its schedule.";
        content.className = "timeline empty-state";
        content.innerHTML = `
            <div class="empty-icon">▦</div>
            <strong>No schedule selected</strong>
            <p>Create an event to generate a sample timeline.</p>
        `;
        return;
    }

    title.textContent = event.name + " · " + event.date;
    content.className = "timeline";

    content.innerHTML = event.schedule.map(item => `
        <div class="timeline-item">
            <div class="timeline-time">${escapeHTML(item[0])}</div>
            <div class="timeline-line"></div>
            <div class="timeline-info">
                <strong>${escapeHTML(item[1])}</strong>
                <p>${escapeHTML(item[2])}</p>
            </div>
        </div>
    `).join("");
}

document.getElementById("scheduleEventSelect").addEventListener("change", renderSchedule);

/* ---------- BUDGET ---------- */

function renderBudget() {
    const event = getSelectedEvent("budgetEventSelect");

    const total = document.getElementById("budgetTotal");
    const allocated = document.getElementById("budgetAllocated");
    const perGuest = document.getElementById("budgetPerGuest");
    const label = document.getElementById("budgetEventLabel");
    const content = document.getElementById("budgetContent");

    if (!event) {
        total.textContent = formatMoney(0);
        allocated.textContent = formatMoney(0);
        perGuest.textContent = formatMoney(0);
        label.textContent = "No event selected";

        content.className = "empty-state";
        content.innerHTML = `
            <div class="empty-icon">₹</div>
            <strong>No budget data yet</strong>
            <p>Create an event to see a suggested budget breakdown.</p>
        `;
        return;
    }

    total.textContent = formatMoney(event.budget);
    allocated.textContent = formatMoney(event.budget);
    perGuest.textContent = formatMoney(event.budget / Math.max(1, event.guests));
    label.textContent = event.name;

    content.className = "";

    content.innerHTML = event.budgetBreakdown.map(category => `
        <div class="budget-row">
            <strong>${escapeHTML(category.name)}</strong>
            <div class="budget-bar">
                <span style="width:${category.percentage}%"></span>
            </div>
            <span>${formatMoney(category.amount)}</span>
        </div>
    `).join("");
}

document.getElementById("budgetEventSelect").addEventListener("change", renderBudget);

/* ---------- GUEST MANAGER ---------- */

document.getElementById("guestForm").addEventListener("submit", function (event) {
    event.preventDefault();

    const name = document.getElementById("guestName").value.trim();
    const email = document.getElementById("guestEmail").value.trim();
    const eventId = document.getElementById("guestEvent").value;

    if (!name || !eventId) {
        showToast("Enter a guest name and select an event.");
        return;
    }

    data.guests.push({
        id: createId(),
        name,
        email,
        eventId,
        status: "Pending"
    });

    saveData();
    this.reset();
    renderGuests();
    renderDashboard();

    showToast("Guest added successfully.");
});

function renderGuests() {
    const total = data.guests.length;
    const confirmed = data.guests.filter(guest => guest.status === "Confirmed").length;
    const pending = data.guests.filter(guest => guest.status === "Pending").length;
    const declined = data.guests.filter(guest => guest.status === "Declined").length;

    document.getElementById("guestTotal").textContent = total;
    document.getElementById("guestConfirmed").textContent = confirmed;
    document.getElementById("guestPending").textContent = pending;
    document.getElementById("guestDeclined").textContent = declined;

    const container = document.getElementById("guestList");

    if (!total) {
        container.innerHTML = '<p class="muted empty-message">No guests added yet.</p>';
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr><th>GUEST</th><th>EVENT</th><th>EMAIL</th><th>RSVP STATUS</th><th>ACTION</th></tr>
            </thead>
            <tbody>
                ${data.guests.map(guest => {
                    const linkedEvent = data.events.find(item => item.id === guest.eventId);

                    return `
                        <tr>
                            <td><strong>${escapeHTML(guest.name)}</strong></td>
                            <td>${escapeHTML(linkedEvent ? linkedEvent.name : "Event removed")}</td>
                            <td>${escapeHTML(guest.email || "—")}</td>
                            <td>
                                <select class="status-select" data-guest-status="${escapeHTML(guest.id)}">
                                    ${["Pending", "Confirmed", "Declined"].map(status => `
                                        <option ${guest.status === status ? "selected" : ""}>${status}</option>
                                    `).join("")}
                                </select>
                            </td>
                            <td><button class="delete-button" data-delete-guest="${escapeHTML(guest.id)}" aria-label="Delete guest">×</button></td>
                        </tr>
                    `;
                }).join("")}
            </tbody>
        </table>
    `;

    container.querySelectorAll("[data-guest-status]").forEach(select => {
        select.addEventListener("change", () => {
            const guest = data.guests.find(item => item.id === select.dataset.guestStatus);
            if (!guest) return;

            guest.status = select.value;
            saveData();
            renderGuests();
        });
    });

    container.querySelectorAll("[data-delete-guest]").forEach(button => {
        button.addEventListener("click", () => {
            data.guests = data.guests.filter(
                guest => guest.id !== button.dataset.deleteGuest
            );

            saveData();
            renderGuests();
            renderDashboard();
            showToast("Guest removed.");
        });
    });
}

/* ---------- TASK MANAGER ---------- */

document.getElementById("taskForm").addEventListener("submit", function (event) {
    event.preventDefault();

    const name = document.getElementById("taskName").value.trim();
    const eventId = document.getElementById("taskEvent").value;
    const priority = document.getElementById("taskPriority").value;

    if (!name || !eventId) {
        showToast("Enter a task and select an event.");
        return;
    }

    data.tasks.push({
        id: createId(),
        eventId,
        name,
        priority,
        completed: false
    });

    saveData();
    this.reset();
    renderTasks();
    renderDashboard();

    showToast("Task added successfully.");
});

function renderTasks() {
    const container = document.getElementById("taskList");
    const total = data.tasks.length;
    const completed = data.tasks.filter(task => task.completed).length;
    const percentage = total ? Math.round(completed / total * 100) : 0;

    document.getElementById("taskProgressText").textContent = percentage + "% complete";
    document.getElementById("taskProgressBar").style.width = percentage + "%";

    if (!total) {
        container.innerHTML = '<p class="muted empty-message">No tasks yet. Create an event to generate suggested tasks.</p>';
        return;
    }

    container.innerHTML = data.tasks.map(task => {
        const event = data.events.find(item => item.id === task.eventId);

        return `
            <div class="task-item">
                <input type="checkbox" data-task-check="${escapeHTML(task.id)}"
                    ${task.completed ? "checked" : ""} aria-label="Mark task complete">
                <span class="task-text ${task.completed ? "completed" : ""}">
                    ${escapeHTML(task.name)}
                    <small style="display:block;color:#a0a2b1;margin-top:4px;">
                        ${escapeHTML(event ? event.name : "Event removed")}
                    </small>
                </span>
                <span class="priority ${escapeHTML(task.priority)}">${escapeHTML(task.priority)}</span>
                <button class="delete-button" data-delete-task="${escapeHTML(task.id)}" aria-label="Delete task">×</button>
            </div>
        `;
    }).join("");

    container.querySelectorAll("[data-task-check]").forEach(checkbox => {
        checkbox.addEventListener("change", () => {
            const task = data.tasks.find(item => item.id === checkbox.dataset.taskCheck);
            if (!task) return;

            task.completed = checkbox.checked;
            saveData();
            renderTasks();
            renderDashboard();
        });
    });

    container.querySelectorAll("[data-delete-task]").forEach(button => {
        button.addEventListener("click", () => {
            data.tasks = data.tasks.filter(task => task.id !== button.dataset.deleteTask);
            saveData();
            renderTasks();
            renderDashboard();
            showToast("Task removed.");
        });
    });
}

/* ---------- RISK INTELLIGENCE ---------- */

function renderRisks() {
    const event = getSelectedEvent("riskEventSelect");
    const content = document.getElementById("riskContent");

    if (!event) {
        content.className = "risk-list empty-state";
        content.innerHTML = `
            <div class="empty-icon">⚑</div>
            <strong>No event selected</strong>
            <p>Create an event to see its risk review.</p>
        `;
        return;
    }

    content.className = "risk-list";

    content.innerHTML = event.risks.map(risk => `
        <div class="risk-item">
            <div class="risk-symbol">!</div>
            <div>
                <strong>${escapeHTML(risk.title)}</strong>
                <p>${escapeHTML(risk.description)}</p>
            </div>
            <span class="risk-level">${escapeHTML(risk.level)} consideration</span>
        </div>
    `).join("");
}

document.getElementById("riskEventSelect").addEventListener("change", renderRisks);

/* ---------- SAVED EVENTS ---------- */

function renderSavedEvents() {
    const container = document.getElementById("savedEvents");

    if (!data.events.length) {
        container.innerHTML = `
            <div class="panel empty-state">
                <div class="empty-icon">▣</div>
                <strong>No saved events</strong>
                <p>Your event plans will appear here.</p>
                <button class="outline-button" id="emptyCreateEvent">Create your first event</button>
            </div>
        `;

        document.getElementById("emptyCreateEvent").addEventListener("click", () => {
            openPage("builder");
        });

        return;
    }

    container.innerHTML = data.events.map(event => {
        const date = new Date(event.date + "T00:00:00");
        const taskCount = data.tasks.filter(task => task.eventId === event.id).length;

        return `
            <article class="saved-card">
                <div class="saved-card-top">
                    <span class="live-badge">${escapeHTML(event.type)}</span>
                    <span class="subtle-label">${escapeHTML(event.duration)}</span>
                </div>
                <h3>${escapeHTML(event.name)}</h3>
                <p>${escapeHTML(event.location)}</p>
                <div class="saved-meta">
                    <span>▦ ${date.toLocaleDateString("en-IN")}</span>
                    <span>♧ ${Number(event.guests).toLocaleString("en-IN")} guests</span>
                    <span>₹ ${Number(event.budget).toLocaleString("en-IN")}</span>
                    <span>☷ ${taskCount} tasks</span>
                </div>
                <div class="saved-actions">
                    <button class="outline-button" data-view-event="${escapeHTML(event.id)}">View plan</button>
                    <button class="outline-button" data-print-event="${escapeHTML(event.id)}">Print</button>
                    <button class="danger-button" data-delete-event="${escapeHTML(event.id)}">Delete</button>
                </div>
            </article>
        `;
    }).join("");

    container.querySelectorAll("[data-view-event]").forEach(button => {
        button.addEventListener("click", () => {
            const event = data.events.find(item => item.id === button.dataset.viewEvent);
            if (!event) return;

            currentPlan = event;

            document.getElementById("scheduleEventSelect").value = event.id;
            document.getElementById("budgetEventSelect").value = event.id;
            document.getElementById("riskEventSelect").value = event.id;

            openPage("schedule");
            renderSchedule();
        });
    });

    container.querySelectorAll("[data-print-event]").forEach(button => {
        button.addEventListener("click", () => {
            const event = data.events.find(item => item.id === button.dataset.printEvent);
            if (!event) return;

            document.getElementById("scheduleEventSelect").value = event.id;
            renderSchedule();
            openPage("schedule");

            setTimeout(() => window.print(), 300);
        });
    });

    container.querySelectorAll("[data-delete-event]").forEach(button => {
        button.addEventListener("click", () => {
            const confirmed = confirm("Delete this event and its associated tasks and guests?");
            if (!confirmed) return;

            const id = button.dataset.deleteEvent;

            data.events = data.events.filter(event => event.id !== id);
            data.tasks = data.tasks.filter(task => task.eventId !== id);
            data.guests = data.guests.filter(guest => guest.eventId !== id);

            saveData();
            refreshAll();

            showToast("Event and related records deleted.");
        });
    });
}

/* ---------- SETTINGS ---------- */

function loadSettings() {
    document.getElementById("settingName").value = data.settings.name || "";
    document.getElementById("settingCurrency").value = data.settings.currency || "INR";
}

document.getElementById("saveSettings").addEventListener("click", () => {
    data.settings.name = document.getElementById("settingName").value.trim() || "Event Planner";
    data.settings.currency = document.getElementById("settingCurrency").value;

    saveData();
    refreshAll();

    showToast("Preferences saved.");
});

document.getElementById("clearData").addEventListener("click", () => {
    const confirmed = confirm(
        "This will permanently delete all Agent Trio events, tasks, guests and settings stored in this browser. Continue?"
    );

    if (!confirmed) return;

    data = structuredClone(defaultData);
    currentPlan = null;

    saveData();
    refreshAll();
    openPage("dashboard");

    showToast("Local planner data cleared.");
});

/* ---------- REFRESH ---------- */

function refreshAll() {
    populateEventSelectors();
    renderDashboard();
    renderSavedEvents();
    renderTasks();
    renderGuests();
    renderSchedule();
    renderBudget();
    renderRisks();
    loadSettings();
}

/* ---------- INITIALIZATION ---------- */

function initializeDatePicker() {
    const dateInput = document.getElementById("eventDate");
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    dateInput.min = `${year}-${month}-${day}`;
}

initializeDatePicker();
refreshAll();
