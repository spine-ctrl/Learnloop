PYTHON := $(CURDIR)/.venv/bin/python

.PHONY: setup check migrate seed seed-demo sample-data run-api run-web

setup:
	./scripts/setup.sh

check:
	./scripts/check.sh

migrate:
	cd backend && $(PYTHON) -m alembic -c alembic.ini upgrade head

seed:
	cd backend && $(PYTHON) -m app.seed

seed-demo:
	$(PYTHON) scripts/seed_demo.py

sample-data:
	$(PYTHON) scripts/dev_sample_data.py

run-api:
	cd backend && $(PYTHON) -m flask --app app:create_app run --debug --port 5000

run-web:
	cd web && npm run dev
