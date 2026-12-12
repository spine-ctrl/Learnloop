# ruff: noqa: E501
"""Static sample content for the development database.

The data is deliberately varied so Explore filters, pagination, moderation and
reports all have something real to show. It is only imported by
``scripts/dev_sample_data.py``.
"""

from __future__ import annotations

ACCOUNTS = (
    (
        "student@learnloop.test",
        "StudentPass123!",
        "Priya Raman",
        "student",
        10,
        "mint",
        ("science", "mathematics"),
    ),
    (
        "moderator@learnloop.test",
        "ModeratorPass123!",
        "Maya Joshi",
        "moderator",
        12,
        "lilac",
        ("social-studies", "languages"),
    ),
    (
        "admin@learnloop.test",
        "AdminPass123!",
        "Arjun Mehta",
        "admin",
        12,
        "butter",
        ("computer-science", "mathematics"),
    ),
    ("ravi@learnloop.test", "ContribPass123!", "Ravi Shah", "student", 9, "sky", ("science",)),
    ("meera@learnloop.test", "ContribPass123!", "Meera Nair", "student", 11, "peach", ("languages", "exam-preparation")),
    ("samuel@learnloop.test", "ContribPass123!", "Samuel Okafor", "student", 8, "mint", ("social-studies",)),
    ("nina@learnloop.test", "ContribPass123!", "Nina Patel", "student", 10, "lilac", ("computer-science",)),
)

# key, title, category slug, grade, language, file type, status, owner email,
# description, views, downloads, days ago, tags
RESOURCES = (
    ("cell-notes", "Cell biology revision notes", "science", 9, "English", "pdf", "published", "ravi@learnloop.test", "Organelles, plant and animal cells, with labelled diagrams and a quick quiz.", 412, 96, 3, ("biology", "cells", "revision")),
    ("photosynthesis", "Photosynthesis in five diagrams", "science", 10, "English", "pdf", "published", "ravi@learnloop.test", "A visual walkthrough of light reactions and the Calvin cycle.", 287, 61, 6, ("biology", "photosynthesis")),
    ("periodic-table", "Periodic table patterns explained", "science", 10, "English", "pptx", "published", "student@learnloop.test", "Groups, periods and trends in reactivity with worked examples.", 198, 44, 9, ("chemistry", "periodic-table")),
    ("forces-motion", "Forces and motion problem set", "science", 8, "English", "docx", "published", "samuel@learnloop.test", "Twenty practice questions on speed, acceleration and Newton's laws.", 156, 39, 12, ("physics", "motion")),
    ("algebra-basics", "Algebra basics: solving equations", "mathematics", 7, "English", "pdf", "published", "student@learnloop.test", "Step-by-step notes from one-step equations to brackets on both sides.", 523, 141, 2, ("algebra", "equations")),
    ("geometry-angles", "Angles and triangles cheat sheet", "mathematics", 8, "Hindi", "png", "published", "meera@learnloop.test", "A one-page visual reference for angle rules and triangle properties.", 344, 88, 5, ("geometry", "angles")),
    ("statistics-intro", "Mean, median and mode with real data", "mathematics", 9, "English", "pdf", "published", "nina@learnloop.test", "Learn averages by working through a school survey data set.", 274, 57, 8, ("statistics", "data")),
    ("trigonometry", "Trigonometry without the panic", "mathematics", 11, "English", "pdf", "published", "student@learnloop.test", "Sine, cosine and tangent explained with right-triangle examples.", 611, 176, 4, ("trigonometry", "revision")),
    ("essay-planning", "Plan an essay in 15 minutes", "languages", 9, "English", "docx", "published", "meera@learnloop.test", "A repeatable structure for introductions, paragraphs and conclusions.", 231, 63, 7, ("writing", "essay")),
    ("hindi-verbs", "Hindi verb conjugation drill", "languages", 7, "Hindi", "pdf", "published", "meera@learnloop.test", "Present, past and future forms with 40 fill-in practice sentences.", 189, 51, 10, ("hindi", "grammar")),
    ("reading-inference", "Reading between the lines", "languages", 8, "English", "pdf", "published", "samuel@learnloop.test", "Practice inference questions with model answers.", 145, 29, 14, ("reading", "comprehension")),
    ("python-loops", "Python loops from zero", "computer-science", 9, "English", "pdf", "published", "nina@learnloop.test", "For loops, while loops and three small projects you can run today.", 702, 213, 1, ("python", "loops")),
    ("html-css", "Build your first web page", "computer-science", 8, "English", "pptx", "published", "nina@learnloop.test", "HTML structure and CSS colour, spacing and type basics.", 388, 104, 5, ("html", "css")),
    ("spreadsheets", "Spreadsheet formulas for projects", "computer-science", 10, "English", "docx", "published", "admin@learnloop.test", "SUM, AVERAGE, IF and lookup formulas with a marks tracker.", 219, 72, 11, ("spreadsheets", "data")),
    ("algorithms", "Sorting algorithms visualised", "computer-science", 11, "English", "video", "published", "nina@learnloop.test", "A short video comparing bubble, insertion and merge sort.", 455, 84, 6, ("algorithms", "sorting")),
    ("indus-valley", "Indus Valley civilisation timeline", "social-studies", 7, "English", "pdf", "published", "samuel@learnloop.test", "Cities, trade and daily life on one clear timeline.", 267, 61, 9, ("history", "indus-valley")),
    ("maps-skills", "Map skills: scale and direction", "social-studies", 6, "English", "png", "published", "samuel@learnloop.test", "A labelled practice map with eight coordinate questions.", 132, 36, 13, ("geography", "maps")),
    ("civics-rights", "Rights and responsibilities", "social-studies", 9, "Bengali", "pdf", "published", "meera@learnloop.test", "How rights work in a community, with case studies for discussion.", 98, 21, 17, ("civics", "rights")),
    ("exam-timetable", "A calm 14-day revision timetable", "exam-preparation", 10, "English", "pdf", "published", "student@learnloop.test", "A printable plan that balances subjects, rest and practice papers.", 812, 231, 2, ("revision", "timetable")),
    ("past-paper-maths", "Mathematics past paper walkthrough", "exam-preparation", 10, "English", "video", "published", "student@learnloop.test", "Worked solutions to a full past paper, question by question.", 621, 155, 4, ("past-paper", "mathematics")),
    ("exam-stress", "Managing exam stress", "exam-preparation", 12, "English", "pdf", "published", "moderator@learnloop.test", "Practical routines for sleep, focus and asking for help.", 356, 92, 8, ("wellbeing", "exams")),
    ("cooking-measures", "Cooking measurements made simple", "skills-and-vocational", 7, "English", "txt", "published", "samuel@learnloop.test", "Convert cups, grams and millilitres without a calculator.", 84, 17, 16, ("cooking", "measurement")),
    ("bicycle-repair", "Fix a flat bicycle tyre", "skills-and-vocational", 9, "English", "video", "published", "ravi@learnloop.test", "A five-minute walkthrough with the tools you actually need.", 176, 43, 12, ("repair", "bicycle")),
    ("sewing-basics", "Sewing a straight seam", "skills-and-vocational", 8, "Hindi", "png", "published", "meera@learnloop.test", "A visual guide to threading, pinning and sewing a straight seam.", 73, 15, 19, ("sewing", "craft")),
    ("study-playlist", "Focus music for study", "other", 12, "English", "video", "published", "student@learnloop.test", "A quiet playlist for homework sessions.", 45, 6, 21, ("focus", "study")),
    ("school-clubs", "Start a school study club", "other", 10, "English", "docx", "published", "moderator@learnloop.test", "A simple plan for finding a room, a time and your first members.", 62, 11, 24, ("community", "study-club")),
    ("note-taking", "Note-taking styles compared", "other", 11, "English", "pdf", "published", "admin@learnloop.test", "Cornell, mind map and outline notes side by side.", 301, 76, 15, ("notes", "study-skills")),
    ("water-cycle", "The water cycle in pictures", "science", 6, "English", "png", "published", "samuel@learnloop.test", "Evaporation, condensation and precipitation on one labelled poster.", 118, 28, 23, ("geography", "water-cycle")),
    ("fractions", "Fractions with pizza and rulers", "mathematics", 5, "English", "pdf", "published", "student@learnloop.test", "Equivalent fractions and simple addition using everyday examples.", 203, 49, 27, ("fractions", "primary")),
    ("english-tenses", "English tenses quick reference", "languages", 6, "English", "txt", "published", "meera@learnloop.test", "A plain-language table of twelve tenses with examples.", 157, 33, 30, ("english", "grammar")),
    ("pending-lab", "Pending science lab safety sheet", "science", 9, "English", "pdf", "pending", "ravi@learnloop.test", "A draft safety checklist waiting for a first review.", 0, 0, 1, ("safety", "lab")),
    ("pending-poem", "Pending poem analysis notes", "languages", 10, "English", "docx", "pending", "meera@learnloop.test", "Annotated notes on imagery and rhythm for review.", 0, 0, 2, ("poetry", "analysis")),
    ("changes-map", "Needs clearer map labels", "social-studies", 7, "English", "png", "needs_changes", "samuel@learnloop.test", "A map draft that needs brighter labels before publishing.", 0, 0, 4, ("geography",)) ,
    ("changes-code", "Needs a working code example", "computer-science", 9, "English", "pdf", "needs_changes", "nina@learnloop.test", "An explanation that needs a runnable example.", 0, 0, 5, ("python",)),
    ("rejected-copy", "Rejected copied worksheet", "mathematics", 8, "English", "pdf", "rejected", "ravi@learnloop.test", "This upload was rejected because the source was not credited.", 0, 0, 6, ("worksheet",)),
    ("hidden-old", "Hidden old exam list", "exam-preparation", 12, "English", "docx", "hidden", "meera@learnloop.test", "A hidden resource kept for the moderation demo.", 12, 2, 20, ("past-paper",)),
)

REVIEWS = (
    ("cell-notes", "student@learnloop.test", 5, "The diagrams made organelles click for me."),
    ("cell-notes", "samuel@learnloop.test", 4, "Clear and short enough for a quick revision."),
    ("algebra-basics", "meera@learnloop.test", 5, "I finally understand moving terms across the equals sign."),
    ("algebra-basics", "samuel@learnloop.test", 4, "Good examples, would love a few harder questions."),
    ("python-loops", "student@learnloop.test", 5, "Ran the first project and it worked. Very motivating."),
    ("trigonometry", "admin@learnloop.test", 4, "Useful summary, especially the triangle diagrams."),
    ("exam-timetable", "ravi@learnloop.test", 5, "The rest days stopped me burning out."),
    ("past-paper-maths", "nina@learnloop.test", 4, "Slow enough to follow and the answers are explained."),
    ("hindi-verbs", "student@learnloop.test", 4, "The drill sentences are handy."),
    ("html-css", "admin@learnloop.test", 5, "A neat first lesson for new coders."),
)

REPORTS = (
    ("forces-motion", "ravi@learnloop.test", "broken_file", "The download opens a blank page on my phone."),
    ("study-playlist", "meera@learnloop.test", "copyright", "I think this playlist includes a track that is not licensed."),
    ("water-cycle", "samuel@learnloop.test", "duplicate", "This looks like the same poster uploaded twice."),
    ("civics-rights", "student@learnloop.test", "inappropriate", "One example feels too personal for younger students."),
)

FEEDBACK = (
    ("idea", "new", "student@learnloop.test", "/explore", "Could we filter past papers by exam board?"),
    ("problem", "new", "ravi@learnloop.test", "/resources/cell-notes", "The download button did nothing on my older phone."),
    ("praise", "read", "meera@learnloop.test", "/dashboard", "The study path layout is lovely and easy to follow."),
    ("idea", "done", "admin@learnloop.test", "/admin", "Please add a weekly digest of new resources."),
)
