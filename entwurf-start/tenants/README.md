# Partners (white label)

One folder per partner: `tenant.json` and the pictures it names. What a
partner can change is exactly what `brand.js` reads; see
docs/WHITELABEL_PLAN.md. `demo/` is an invented partner ("Musterrahmen")
used by the tests and to show the idea.

    python3 -I tools/build_tenant.py tenants/demo <output folder>

writes the finished static folder from the last commit.
