# Roles and access

The source of truth is `backend/app/permissions.py`. The server enforces it; the UI hides what a role cannot use.

## Who gets which role

| Role | Give it to | Sees | What it is |
|---|---|---|---|
| **Super Administrator** (`SUPER_ADMIN`) 🔒 | Founder / owner of the workspace (keep to 1–2 people) | All | Everything, including granting privileged roles and permanent erasure. |
| **Administrator** (`ADMIN`) 🔒 | Office of operations, workspace administrator | All | Runs the workspace. Cannot change privileged accounts. |
| **Executive** (`EXECUTIVE`) 🔒 | CEO, CTO, CFO, COO, VP, Director | All | Reads company-wide work and analytics. Manages only their own meetings and tasks. |
| **Auditor / Compliance** (`AUDITOR`) 🔒 | Internal auditor, compliance officer, legal reviewer | All | Read-only: company-wide records, audit log and e-mail log. |
| **IT Administrator** (`IT_ADMIN`) 🔒 | IT administrator, systems / DevOps support | Own | Integrations, system health and account on/off. No access to others' meetings. |
| **HR Manager** (`HR_MANAGER`) | HR manager, HR operations, people team | Own | Employees, departments, projects and voice profiles. No access to others' meetings. |
| **Department Head** (`DEPARTMENT_HEAD`) | Head of Engineering / Sales / Finance and so on | Department | Sees and steers the work of their whole department. |
| **Project Manager** (`PROJECT_MANAGER`) | Project, programme or product manager | Project | Sees and steers the work of projects they belong to. |
| **Manager** (`MANAGER`) | Engineering manager, sales manager, any people manager | Team | Their meetings and their direct reports' work. |
| **Team Lead** (`TEAM_LEAD`) | Tech lead, shift lead, squad lead | Team | Like a manager, without external exports, calendar sync or the e-mail log. |
| **Meeting Coordinator** (`COORDINATOR`) | Executive assistant, secretary, scrum master | Own | Runs meetings and minutes for others (secretary, assistant, scrum master). |
| **Employee** (`EMPLOYEE`) | Engineer, designer, analyst, sales associate and other staff | Own | Meetings they attend and tasks assigned to them. |
| **Contractor / Intern** (`CONTRACTOR`) | Contractor, consultant, intern, temporary staff | Own | As Employee, without minutes download or a stored voice profile. |

🔒 Only a Super Administrator can grant this role or change an account that holds it.

## Data scope (whose meetings and tasks are visible)

- **Own**: meetings you attend (or created, if your role creates them) and tasks assigned to you (or by you).
- **Team**: Own, plus your direct reports.
- **Project**: Team, plus projects you are a member of.
- **Department**: Team, plus everyone in your department.
- **All**: the whole company.

Seeing is not changing. Only Super Administrator and Administrator can manage any meeting or task. Everyone else manages what they own, and for tasks also their team, department or project.

## Permission matrix

Column codes: SA = Super Administrator, AD = Administrator, EX = Executive, AU = Auditor / Compliance, IT = IT Administrator, HR = HR Manager, DH = Department Head, PM = Project Manager, MG = Manager, TL = Team Lead, CO = Meeting Coordinator, EM = Employee, CT = Contractor / Intern.

| Permission | SA | AD | EX | AU | IT | HR | DH | PM | MG | TL | CO | EM | CT |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `meetings.create` | ✓ | ✓ | ✓ |  |  |  | ✓ | ✓ | ✓ | ✓ | ✓ |  |  |
| `meetings.manage_all` | ✓ | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| `meetings.delete` | ✓ | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| `minutes.download` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `tasks.manage` | ✓ | ✓ | ✓ |  |  |  | ✓ | ✓ | ✓ | ✓ | ✓ |  |  |
| `tasks.manage_all` | ✓ | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| `tasks.view_meeting` | ✓ | ✓ | ✓ | ✓ |  |  | ✓ | ✓ | ✓ | ✓ | ✓ |  |  |
| `tasks.export` | ✓ | ✓ |  |  |  |  | ✓ | ✓ | ✓ |  |  |  |  |
| `calendar.sync` | ✓ | ✓ |  |  |  |  | ✓ | ✓ | ✓ |  | ✓ |  |  |
| `analytics.view` | ✓ | ✓ | ✓ | ✓ |  |  | ✓ | ✓ | ✓ | ✓ |  |  |  |
| `history.view` | ✓ | ✓ | ✓ | ✓ |  |  | ✓ | ✓ | ✓ | ✓ |  |  |  |
| `email_log.view` | ✓ | ✓ | ✓ | ✓ |  |  | ✓ | ✓ | ✓ |  |  |  |  |
| `email_log.view_all` | ✓ | ✓ |  | ✓ |  |  |  |  |  |  |  |  |  |
| `directory.view` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  |  |
| `directory.manage` | ✓ | ✓ |  |  |  | ✓ |  |  |  |  |  |  |  |
| `voice.self` | ✓ | ✓ | ✓ |  | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |  |
| `voice.manage` | ✓ | ✓ |  |  |  | ✓ |  |  |  |  |  |  |  |
| `accounts.manage` | ✓ | ✓ |  |  | ✓ |  |  |  |  |  |  |  |  |
| `accounts.assign_roles` | ✓ | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| `org.settings` | ✓ | ✓ |  |  |  |  |  |  |  |  |  |  |  |
| `integrations.manage` | ✓ | ✓ |  |  | ✓ |  |  |  |  |  |  |  |  |
| `system.health` | ✓ | ✓ |  |  | ✓ |  |  |  |  |  |  |  |  |
| `audit.view` | ✓ | ✓ |  | ✓ |  |  |  |  |  |  |  |  |  |

Everyone signed in can also manage their own profile, password, two-step login and notifications, and acknowledge and update their own tasks.
Permanent deletion of accounts and employees, and renaming accounts, stay with the Super Administrator.

## Setup notes

- Department Head, Project Manager, Manager and Team Lead only see wider data when the account is linked to an employee record with the department, project membership or direct reports filled in.
- New registrations start as Employee. Existing Super Admin, Admin, Manager and Employee accounts keep their access. No database migration is needed.

## Departments, roles and sub-roles

A job title suggests an access level; it never grants it. An administrator assigns it under Manage, Accounts.

### Executive Leadership

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| C-Suite | Chief Executive Officer | Executive |
| C-Suite | Chief Operating Officer | Executive |
| C-Suite | Chief Financial Officer | Executive |
| C-Suite | Chief Technology Officer | Executive |
| Executive Office | Chief of Staff | Meeting Coordinator |
| Executive Office | Executive Assistant | Meeting Coordinator |

### Engineering

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Development | Head of Engineering | Department Head |
| Development | Engineering Manager | Manager |
| Development | Tech Lead | Team Lead |
| Development | Senior Software Engineer | Employee |
| Development | Software Engineer | Employee |
| Development | Junior Software Engineer | Employee |
| Development | Engineering Intern | Contractor / Intern |
| Quality Assurance | QA Manager | Manager |
| Quality Assurance | QA Lead | Team Lead |
| Quality Assurance | QA Engineer | Employee |
| Quality Assurance | Test Analyst | Employee |
| DevOps | DevOps Lead | Team Lead |
| DevOps | DevOps Engineer | Employee |
| DevOps | Site Reliability Engineer | Employee |

### Product and Design

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Product | Head of Product | Department Head |
| Product | Product Analyst | Employee |
| Product | Product Manager | Project Manager |
| Design | Design Manager | Manager |
| Design | Design Lead | Team Lead |
| Design | UI/UX Designer | Employee |
| Design | Graphic Designer | Employee |
| Delivery | Project Manager | Project Manager |
| Delivery | Scrum Master | Meeting Coordinator |

### Information Technology

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| IT Operations | Head of IT | IT Administrator |
| IT Operations | IT Administrator | IT Administrator |
| IT Operations | IT Support Specialist | Employee |
| Security | Security Lead | Team Lead |
| Security | Security Analyst | Employee |

### Human Resources

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| People Operations | HR Manager | HR Manager |
| People Operations | HR Business Partner | HR Manager |
| People Operations | HR Executive | Employee |
| Talent | Talent Acquisition Lead | Team Lead |
| Talent | Recruiter | Employee |
| Talent | HR Intern | Contractor / Intern |

### Finance and Accounting

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Accounting | Head of Finance | Department Head |
| Accounting | Finance Manager | Manager |
| Accounting | Accounts Lead | Team Lead |
| Accounting | Accountant | Employee |
| Accounting | Payroll Specialist | Employee |
| Accounting | Finance Intern | Contractor / Intern |
| Planning | Financial Analyst | Employee |

### Legal and Compliance

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Legal | Head of Legal | Department Head |
| Legal | Legal Counsel | Employee |
| Legal | Paralegal | Employee |
| Compliance | Compliance Officer | Auditor / Compliance |
| Compliance | Internal Auditor | Auditor / Compliance |

### Sales

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Direct Sales | Head of Sales | Department Head |
| Direct Sales | Sales Manager | Manager |
| Direct Sales | Sales Team Lead | Team Lead |
| Direct Sales | Account Executive | Employee |
| Direct Sales | Sales Development Representative | Employee |
| Direct Sales | Sales Intern | Contractor / Intern |

### Marketing

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Marketing | Head of Marketing | Department Head |
| Marketing | Marketing Manager | Manager |
| Marketing | Content Lead | Team Lead |
| Marketing | Marketing Specialist | Employee |
| Marketing | Content Writer | Employee |
| Marketing | SEO Specialist | Employee |
| Marketing | Marketing Intern | Contractor / Intern |

### Customer Support

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Support | Head of Customer Success | Department Head |
| Support | Support Manager | Manager |
| Support | Support Team Lead | Team Lead |
| Support | Customer Success Manager | Employee |
| Support | Support Agent | Employee |

### Operations and Administration

| Role | Sub-role (job title) | Usual access |
|---|---|---|
| Operations | Head of Operations | Department Head |
| Operations | Operations Manager | Manager |
| Operations | Operations Analyst | Employee |
| Office Administration | Office Administrator | Meeting Coordinator |
| Office Administration | Receptionist | Employee |
| Office Administration | Consultant | Contractor / Intern |
| Procurement | Procurement Manager | Manager |
| Procurement | Procurement Officer | Employee |
