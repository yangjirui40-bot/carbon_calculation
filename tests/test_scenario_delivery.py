"""Compare saved monthly plans against an independently calculated three-month fixture."""
import os
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from fastapi.testclient import TestClient
from app.main import app

assert os.environ["DATABASE_URL"].rsplit("/", 1)[-1].startswith("carbonspeed_test_ops_")
tag = uuid4().hex[:8]
api = "/api/v1"
with TestClient(app) as client:
    def login(name, password):
        r = client.post(api+"/auth/login", data={"username": name, "password": password})
        r.raise_for_status()
        return {"Authorization":"Bearer "+r.json()["access_token"]}

    name = "plans-"+tag
    password = "Fixture-"+tag
    created = client.post(api+"/auth/register", json={"username":name, "password":password,
                          "email":name+"@example.test", "company_name":"精密电子制造验收"})
    created.raise_for_status()
    cid = created.json()["company_id"]
    h = login(name, password)
    def post(path, payload):
        response = client.post(api+path, headers=h, json=payload)
        response.raise_for_status()
        return response.json()

    def month_run(month, kwh):
        period = "2026-"+month
        post("/records", {"record_no":tag+month,"company_id":cid,"period":period,"scope":"scope2",
                          "category":"electricity","factor_id":"MEE_ELEC_2022_NAT","quantity":kwh,"unit":"kWh"})
        return post("/calculations/enterprise", {"company_id":cid, "period":period})["run_id"]

    months = [month_run(m, kwh) for m, kwh in [("09",1000),("10",2000),("11",3000)]]
    run = months[-1]
    payload = {"company_id":cid,"scenario_name":"设备节电","baseline_run_id":run,
               "forecast_months":36,"electricity_saving_rate":0.25,"procurement_reduction_rate":0,
               "finance":{"capex":5000,"annual_opex":50,"annual_saving":1300,"carbon_price":100,"project_life":3}}
    preview = post("/simulator/preview", payload)["data"]
    model = preview["projection"]
    expected = (1000+2000+3000)/3*0.5366
    assert len(model["forecast"]) == 36
    assert model["forecast"][0]["period"] == "2026-12" and model["forecast"][-1]["period"] == "2029-11"
    assert all(abs(row["baseline_kgco2e"]-expected)<1e-6 and
               abs(row["scenario_kgco2e"]-expected*0.75)<1e-6 for row in model["forecast"])
    assert preview["roi"]["annual_carbon_revenue"] == round(expected*0.25*12/1000*100, 2)
    print("[OK] 36 个规划月及 12 个月碳收益与独立复算一致")
    path = f"/simulator/company/{cid}/saved-trajectories"
    assert not client.get(api+path,headers=h).json()["scenarios"]
    saved = post("/simulator/run", payload)["data"]
    assert saved["projection"] == model
    short = post("/simulator/run", {**payload,"scenario_name":"采购组合","forecast_months":6})["data"]
    listed = client.get(api+f"/simulator/company/{cid}/scenarios",headers=h).json()
    assert [row["forecast_months"] for row in listed] == [6,36]
    month_run("12",12000)
    curves = client.get(api+path,headers=h,params={"baseline_run_id":run}).json()
    assert [row["forecast"] for row in curves["scenarios"]] == [model["forecast"],short["projection"]["forecast"]]
    assert client.get(api+path,headers=h,params={"baseline_run_id":"absent"}).status_code == 404
    print("[OK] 同一基线按保存区间比较，后续核算未改写曲线")
    admin = login("admin","admin123")
    audit_name = name+"-audit"
    client.post(api+"/auth/users", headers=admin, json={"username":audit_name,"password":password,
                "email":audit_name+"@example.test","role":"auditor","company_id":cid}).raise_for_status()
    audit = login(audit_name,password)
    url = api+f"/audit/run/{run}/attest"
    assert client.post(url,headers=audit).status_code == 403
    def attest(_):
        reply = client.post(url,headers=h)
        reply.raise_for_status()
        return reply.json()["attestation_hash"]
    with ThreadPoolExecutor(max_workers=3) as pool:
        assert len(set(pool.map(attest, range(3)))) == 1
    assert client.get(api+f"/audit/run/{run}/attestation",headers=audit).json()["verified"]
    print("[OK] 审计员可核验，重复并发存证返回同一记录")
