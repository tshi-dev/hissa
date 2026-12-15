# Contributing

Bug reports, ideas and pull requests are welcome, in Arabic or English.

**Never include real school data.** That covers staff or pupil names, timetables, login codes, photos, school logos and official workbooks, in issues and screenshots as well as code. Use the sample data.

## Making a change

1. Edit files in `src/`, not `dist/`. The build replaces `dist/` every time.
2. Run `python build.py`.
3. Run the tests in `tests/` that touch your change, and add to them when you add behaviour.
4. Open a pull request that says what changed and how you checked it. Add a phone screenshot for anything visible.

## Keep in mind

- People use the portal on a phone, between lessons. Check it at 390 pixels wide.
- The interface is Arabic and right to left.
- Access rules belong in the database functions. Hiding something on the page does not protect it.
- New names or addresses go in `config.json`, not in the code.

For larger ideas, open an issue first. The list in [PROPOSAL.en.md](PROPOSAL.en.md) is a good place to start.
