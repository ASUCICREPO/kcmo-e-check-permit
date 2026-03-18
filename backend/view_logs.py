#!/usr/bin/env python3
"""
View Lambda logs from CloudWatch in your terminal

Usage:
    python3 view_logs.py           # View last 10 minutes (both lambdas)
    python3 view_logs.py --follow  # Live tail (updates every 5 seconds)
    python3 view_logs.py inbound   # View only inbound lambda
    python3 view_logs.py outbound  # View only outbound lambda
"""
import boto3
import json
import sys
import time
from datetime import datetime, timedelta

with open('cdk.json') as f:
    config = json.load(f)

region = config['context'].get('region', 'us-east-1')
logs = boto3.client('logs', region_name=region)

LOG_GROUPS = {
    'inbound': '/aws/lambda/email-processor',
    'outbound': '/aws/lambda/email-outbound-processor',
}


def view_recent_logs(log_group, label, minutes=10, last_timestamp=None):
    """View logs from the last N minutes"""
    try:
        start_time = last_timestamp or int(
            (datetime.now() - timedelta(minutes=minutes)).timestamp() * 1000
        )

        response = logs.filter_log_events(
            logGroupName=log_group,
            startTime=start_time,
        )

        events = response['events']
        new_last_timestamp = start_time

        for event in events:
            timestamp = datetime.fromtimestamp(event['timestamp'] / 1000)
            message = event['message'].strip()

            # Color code by lambda and status
            ts = timestamp.strftime('%H:%M:%S')
            if '✓' in message:
                print(f"\033[92m[{ts}] [{label}] {message}\033[0m")
            elif '⚠️' in message or '✗' in message or 'ERROR' in message:
                print(f"\033[91m[{ts}] [{label}] {message}\033[0m")
            elif '[INIT]' in message:
                print(f"\033[94m[{ts}] [{label}] {message}\033[0m")
            elif 'START' in message or 'END' in message or 'REPORT' in message:
                print(f"\033[90m[{ts}] [{label}] {message}\033[0m")
            else:
                print(f"[{ts}] [{label}] {message}")

            new_last_timestamp = max(new_last_timestamp, event['timestamp'] + 1)

        return new_last_timestamp, len(events)

    except logs.exceptions.ResourceNotFoundException:
        return (
            last_timestamp
            or int((datetime.now() - timedelta(minutes=minutes)).timestamp() * 1000),
            0,
        )
    except Exception as e:
        print(f"❌ Error reading {label} logs: {e}")
        return (
            last_timestamp
            or int((datetime.now() - timedelta(minutes=minutes)).timestamp() * 1000),
            0,
        )


def get_active_groups(args):
    """Determine which log groups to show"""
    if 'inbound' in args:
        return {'inbound': LOG_GROUPS['inbound']}
    elif 'outbound' in args:
        return {'outbound': LOG_GROUPS['outbound']}
    return LOG_GROUPS


def follow_logs(groups):
    """Live tail logs"""
    print("📋 Following logs (Ctrl+C to stop)...\n")
    timestamps = {
        name: int((datetime.now() - timedelta(minutes=5)).timestamp() * 1000)
        for name in groups
    }

    try:
        while True:
            for name, log_group in groups.items():
                timestamps[name], _ = view_recent_logs(
                    log_group, name.upper(), minutes=5,
                    last_timestamp=timestamps[name],
                )
            time.sleep(5)
    except KeyboardInterrupt:
        print("\n\n✓ Stopped following logs")


if __name__ == '__main__':
    groups = get_active_groups(sys.argv)

    if '--follow' in sys.argv or '-f' in sys.argv:
        follow_logs(groups)
    else:
        print(f"📋 Logs from last 10 minutes:\n")
        for name, log_group in groups.items():
            print(f"--- {name.upper()} LAMBDA ---")
            view_recent_logs(log_group, name.upper(), minutes=10)
            print()
        print("💡 Tip: Use 'python3 view_logs.py --follow' to live tail logs")
