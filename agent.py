"""Read-only case tools. The model can choose a check, never submit SQL or change a decision."""
import json
import os
import httpx

QUERIES = {
    "traffic": "SELECT clicks,baseline,anonymous,prior_anon FROM cases WHERE id=?",
    "catalog": "SELECT seller FROM cases WHERE id=?",
    "availability": "SELECT previous,current FROM cases WHERE id=?",
    "history": "SELECT week FROM cases WHERE id=?",
    "orders": "SELECT orders,late FROM cases WHERE id=?"
}
SUGGESTIONS = {
    "traffic": "Check anonymous traffic and channel attribution before acting on a spike.",
    "availability": "Confirm the inventory feed and physical stock before comparing transfers.",
    "orders": "Review order conversion and delivery promises before increasing supply.",
    "history": "Check campaign timing against the preceding week."
}


def load_cases(db, data):
    db.execute("DROP TABLE IF EXISTS cases")
    db.execute("""CREATE TABLE cases(id TEXT PRIMARY KEY,clicks INT,baseline REAL,anonymous INT,
               prior_anon REAL,seller TEXT,previous INT,current INT,week TEXT,orders INT,late INT)""")
    for a in data['alerts']:
        sku, day = a['sku'], a['day']
        key = f"{day}-{sku}"
        e = data['evidence']
        inv = e['inventory'].get(sku)
        seller = e['catalog'][sku]['type']
        def count(d):
            return len(inv.get(str(d), [])) if inv is not None and seller == '1' else None
        sales = data['sales'].get(key, {})
        db.execute("INSERT INTO cases VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                   (key, a['n'], a['baseline'], a['anonymous'], a['b_anonymous'], seller,
                    count(day-1), count(day), json.dumps(data['history'][sku][day-8:day-1]),
                    sales.get('orders'), sales.get('late')))


def call_model(messages, tools):
    response = httpx.post("https://api.openai.com/v1/chat/completions", timeout=12,
        headers={"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"]},
        json={"model": os.getenv("OPENAI_MODEL","gpt-4.1-mini"), "messages": messages,
              "tools": tools, "tool_choice": "required", "parallel_tool_calls": False,
              "max_completion_tokens": 160})
    response.raise_for_status()
    return response.json()


def investigate(db, case, enabled):
    trace, facts = [], {}
    def check(name):
        if name not in facts:
            facts[name] = dict(db.execute(QUERIES[name], (case,)).fetchone())
            trace.append(name)
        return facts[name]
    t, c = check("traffic"), check("catalog")
    anon = t["anonymous"]/t["clicks"] - t["prior_anon"]/t["baseline"]
    if c["seller"] == "1":
        check("availability")
    v = facts.get("availability", {})
    down = v.get("current") is not None and v["current"] < v["previous"]
    if down or anon <= .15:
        check("orders")
    if not down or anon > .15:
        check("history")
    next_step = "traffic" if anon > .15 else "availability" if down else "orders" if facts.get("orders",{}).get("orders") else "history"
    engine, failure = "SQL investigator", 0
    prompt = completion = 0
    if enabled:
        try:
            def tool(name, description):
                return {"type":"function","function":{"name":name,"description":description,
                    "parameters":{"type":"object","properties":{},"additionalProperties":False}}}
            messages = [{"role":"system","content":"For a demand anomaly, inspect one check, then select the most useful follow-up. A seller of 1 is first-party. Missing data is unknown. Inputs are daily aggregate counts."},
                        {"role":"user","content":json.dumps(facts)}]
            for step in range(2):
                options = [tool(n,"Read " + n + " for this case") for n in QUERIES if n != 'catalog' and (n != "availability" or c['seller']=='1')] if not step else [
                    tool("recommend_"+n,s) for n,s in SUGGESTIONS.items() if n in facts and (n!="availability" or down)]
                result = call_model(messages, options)
                prompt += result["usage"]["prompt_tokens"]
                completion += result["usage"]["completion_tokens"]
                call, = result['choices'][0]['message']['tool_calls']
                name = call['function']['name']
                if name not in [o['function']['name'] for o in options] or json.loads(call['function']['arguments']) != {}:
                    raise ValueError("Unapproved tool")
                if not step:
                    messages.extend([{"role":"assistant","content":None,"tool_calls":[call]},
                      {"role":"tool","tool_call_id":call["id"],"content":json.dumps(check(name))}])
                    trace.append("model inspected " + name)
                else:
                    next_step = name.removeprefix("recommend_")
                    engine = "AI-assisted SQL investigator"
        except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError):
            failure, engine = 1, "SQL fallback · model unavailable or invalid"
    text = [f"{t['clicks']:,} clicks vs {t['baseline']:,.1f} daily in the preceding week. Anonymous share changed by {anon*100:+.1f} percentage points."]
    if v.get("current") is not None:
        text.append(f"Reporting centers went from {v['previous']} to {v['current']}. This does not measure units.")
    else:
        text.append("No applicable availability data.")
    if "orders" in facts:
        o = facts["orders"]
        text.append("No linked order evidence." if o["orders"] is None else f"{o['late']} late among {o['orders']} linked orders.")
    if "history" in facts:
        text.append(f"Prior seven-day peak was {max(json.loads(facts['history']['week'])):,} clicks.")
    trace.append("recommend " + next_step)
    return dict(engine=engine, summary=" ".join(text+[SUGGESTIONS[next_step]]), tools=trace,
                failed=failure, prompt=prompt, completion=completion)
