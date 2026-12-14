---
id: command.currentdate
kind: command
title: CurrentDate
symbol: CurrentDate
category: commands/basics/time
summary: Returns today's date as a string such as "14 Dec 2026".
compat: original
see: [command.currenttime]
aliases: [date, today, calendar]
---

## Syntax

```blitz
date$ = CurrentDate()
```

## Returns

The date of the computer's clock in the form `DD Mon YYYY`: two digits for the day, the English three-letter month and four digits for the year, for example `"05 Mar 2027"`. The format is the same in every language setting, so you can take it apart with [Left](help:command.left), [Mid](help:command.mid) and [Right](help:command.right).

## Example

```blitz
d$ = CurrentDate()
Print "Today is " + d
Print "Day " + Left(d, 2) + ", month " + Mid(d, 4, 3) + ", year " + Right(d, 4)
```
