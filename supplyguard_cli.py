"""Command-line access to the flagged anomalies.   python supplyguard_cli.py --help"""
import argparse, json, sys
from casebook import Casebook


def main(argv=None):
    p = argparse.ArgumentParser(prog='supplyguard', description='Read-only questions about SupplyGuard flags.')
    sub = p.add_subparsers(dest='command', required=True)
    s = sub.add_parser('alerts', help='list flagged product-days, strongest first')
    s.add_argument('--limit', type=int, default=10)
    s.add_argument('--day', type=int)
    for name, help_ in (('case', 'show one flag'), ('investigate', 'run the read-only investigation on one flag')):
        s = sub.add_parser(name, help=help_)
        s.add_argument('case_id', help="e.g. 22-7f53769d3f")
    sub.add_parser('forecast', help='compare the forecasting methods')
    sub.add_parser('limits', help='what these flags do and do not show')
    args = p.parse_args(argv)
    book = Casebook()
    try:
        out = {'alerts': lambda: book.list_alerts(args.limit, args.day), 'case': lambda: book.get_case(args.case_id),
               'investigate': lambda: book.investigate(args.case_id), 'forecast': book.forecast, 'limits': book.limits}[args.command]()
    except KeyError as error:
        print(error.args[0], file=sys.stderr)
        return 2
    print(json.dumps(out, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
