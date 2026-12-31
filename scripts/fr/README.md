# Franse testgevallen

`openfisca_cas.py` rekent huishoudens door met OpenFisca-France en schrijft `data/fr/testgevallen/openfisca-2027.json`.
De tests in `packages/engine-fr` vergelijken onze uitkomsten daarmee. OpenFisca valt onder AGPL v3: we gebruiken het
alleen om te controleren en nemen er geen code van over in de site.

```sh
python3 -m venv .venv && .venv/bin/pip install "openfisca-france==177.1.9" pyyaml
.venv/bin/python scripts/fr/openfisca_cas.py
```

Draai dit opnieuw als `data/fr/parameters/2027.yaml` verandert.
