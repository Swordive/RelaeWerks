"""Standard departments -> roles -> sub-roles (job titles), each with the access level it should normally get.

A job title never grants access by itself: an administrator assigns the access role (app/permissions.py).
"""
from app.models.enums import Role as A

X, DH, PM, MG, TL, CO, EM, CT = (A.EXECUTIVE, A.DEPARTMENT_HEAD, A.PROJECT_MANAGER, A.MANAGER, A.TEAM_LEAD,
                                 A.COORDINATOR, A.EMPLOYEE, A.CONTRACTOR)


def _family(head=None, manager=None, lead=None, staff=(), intern=None, extra=()):
    rows = [(head, DH), (manager, MG), (lead, TL), *[(title, EM) for title in staff], (intern, CT), *extra]
    return [(title, access) for title, access in rows if title]


CATALOGUE: dict[str, dict[str, list]] = {
    "Executive Leadership": {"C-Suite": [(t, X) for t in ("Chief Executive Officer", "Chief Operating Officer",
                                                          "Chief Financial Officer", "Chief Technology Officer")],
                             "Executive Office": [("Chief of Staff", CO), ("Executive Assistant", CO)]},
    "Engineering": {
        "Development": _family("Head of Engineering", "Engineering Manager", "Tech Lead",
                               ("Senior Software Engineer", "Software Engineer", "Junior Software Engineer"), "Engineering Intern"),
        "Quality Assurance": _family(manager="QA Manager", lead="QA Lead", staff=("QA Engineer", "Test Analyst")),
        "DevOps": _family(lead="DevOps Lead", staff=("DevOps Engineer", "Site Reliability Engineer"))},
    "Product and Design": {
        "Product": _family("Head of Product", staff=("Product Analyst",), extra=[("Product Manager", PM)]),
        "Design": _family(manager="Design Manager", lead="Design Lead", staff=("UI/UX Designer", "Graphic Designer")),
        "Delivery": [("Project Manager", PM), ("Scrum Master", CO)]},
    "Information Technology": {"IT Operations": [("Head of IT", A.IT_ADMIN), ("IT Administrator", A.IT_ADMIN),
                                                 ("IT Support Specialist", EM)],
                               "Security": _family(lead="Security Lead", staff=("Security Analyst",))},
    "Human Resources": {
        "People Operations": [("HR Manager", A.HR_MANAGER), ("HR Business Partner", A.HR_MANAGER), ("HR Executive", EM)],
        "Talent": _family(lead="Talent Acquisition Lead", staff=("Recruiter",), intern="HR Intern")},
    "Finance and Accounting": {
        "Accounting": _family("Head of Finance", "Finance Manager", "Accounts Lead",
                              ("Accountant", "Payroll Specialist"), "Finance Intern"),
        "Planning": _family(staff=("Financial Analyst",))},
    "Legal and Compliance": {"Legal": _family("Head of Legal", staff=("Legal Counsel", "Paralegal")),
                             "Compliance": [("Compliance Officer", A.AUDITOR), ("Internal Auditor", A.AUDITOR)]},
    "Sales": {"Direct Sales": _family("Head of Sales", "Sales Manager", "Sales Team Lead",
                                      ("Account Executive", "Sales Development Representative"), "Sales Intern")},
    "Marketing": {"Marketing": _family("Head of Marketing", "Marketing Manager", "Content Lead",
                                       ("Marketing Specialist", "Content Writer", "SEO Specialist"), "Marketing Intern")},
    "Customer Support": {"Support": _family("Head of Customer Success", "Support Manager", "Support Team Lead",
                                            ("Customer Success Manager", "Support Agent"))},
    "Operations and Administration": {
        "Operations": _family("Head of Operations", "Operations Manager", staff=("Operations Analyst",)),
        "Office Administration": [("Office Administrator", CO), ("Receptionist", EM), ("Consultant", CT)],
        "Procurement": _family(manager="Procurement Manager", staff=("Procurement Officer",))},
}


def catalogue() -> list[dict]:
    return [{"name": dept, "roles": [{"name": family, "sub_roles": [{"title": t, "access": a.value} for t, a in titles]}
                                     for family, titles in families.items()]}
            for dept, families in CATALOGUE.items()]
