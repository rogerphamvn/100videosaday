#!/usr/bin/env python3
"""Client test nhanh cho MCP server Angle Radar (không cần thư viện MCP).

Chạy: python3 test_client.py [--server ./server.py] [--call angle_radar_status]
Mặc định: initialize -> tools/list -> angle_radar_status -> angle_radar_summary.
"""
import argparse
import json
import os
import subprocess
import sys


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--server", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "server.py"))
    ap.add_argument("--call", default=None, help="tên tool muốn gọi thử (tuỳ chọn)")
    ap.add_argument("--args", default="{}", help="JSON arguments cho --call")
    a = ap.parse_args()

    p = subprocess.Popen(
        [sys.executable, a.server],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, bufsize=1,
    )

    def rpc(obj):
        p.stdin.write(json.dumps(obj, ensure_ascii=False) + "\n")
        p.stdin.flush()
        line = p.stdout.readline()
        if not line:
            err = p.stderr.read() if p.stderr else ""
            raise SystemExit("Server không trả lời. STDERR:\n" + err)
        return json.loads(line)

    init = rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize",
                "params": {"protocolVersion": "2025-06-18", "capabilities": {},
                           "clientInfo": {"name": "test-client", "version": "1"}}})
    print("OK initialize:", init["result"]["serverInfo"])
    p.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}) + "\n")
    p.stdin.flush()

    tools = rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
    names = [t["name"] for t in tools["result"]["tools"]]
    print("OK tools/list:", len(names), "tools")
    for n in names:
        print("  -", n)

    for i, (name, args) in enumerate([("angle_radar_status", {}), ("angle_radar_summary", {"top": 5})]):
        r = rpc({"jsonrpc": "2.0", "id": 10 + i, "method": "tools/call",
                 "params": {"name": name, "arguments": args}})
        txt = r["result"]["content"][0]["text"]
        print(f"\n--- {name} ---")
        print(txt[:800])

    if a.call:
        r = rpc({"jsonrpc": "2.0", "id": 99, "method": "tools/call",
                 "params": {"name": a.call, "arguments": json.loads(a.args)}})
        print(f"\n--- {a.call} ---")
        print(r["result"]["content"][0]["text"][:1500])

    p.stdin.close()
    p.terminate()
    print("\nTEST_CLIENT_OK")


if __name__ == "__main__":
    main()
