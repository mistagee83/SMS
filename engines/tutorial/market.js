// The Morzsa Pékség market for the intro missions (SPEC 8.4), copied from samples/tasks/morzsa-pekseg.json
// (a test keeps the two in step). Budget and length come from each mission.
export const MORZSA = {
  "company": "Morzsa Pékség",
  "brief": "Kalászdi kézműves pékség. Tavasszal elindítják az online előrendelést (kenyér, péksütemény, torta), átvétel a boltban. Cél: online rendelések, 14 nap, 60 000 Ft.",
  "goal": "sales",
  "startDate": "2026-03-09",
  "competition": 1,
  "season": [
    {
      "from": "2026-03-13",
      "to": "2026-03-15",
      "factor": 1.1
    }
  ],
  "weekdayConversion": [
    0.9,
    0.9,
    0.95,
    1,
    1.15,
    1.25,
    1.1
  ],
  "regions": {
    "Dunavár": 0.35,
    "Napkút": 0.25,
    "Tölgyesd": 0.2,
    "Révhalom": 0.15,
    "Kalászd": 0.05
  },
  "population": [
    {
      "age": "18-24",
      "gender": "f",
      "size": 312000
    },
    {
      "age": "18-24",
      "gender": "m",
      "size": 288000
    },
    {
      "age": "25-34",
      "gender": "f",
      "size": 572000
    },
    {
      "age": "25-34",
      "gender": "m",
      "size": 528000
    },
    {
      "age": "35-44",
      "gender": "f",
      "size": 650000
    },
    {
      "age": "35-44",
      "gender": "m",
      "size": 600000
    },
    {
      "age": "45-54",
      "gender": "f",
      "size": 572000
    },
    {
      "age": "45-54",
      "gender": "m",
      "size": 528000
    },
    {
      "age": "55-64",
      "gender": "f",
      "size": 494000
    },
    {
      "age": "55-64",
      "gender": "m",
      "size": 456000
    },
    {
      "age": "65+",
      "gender": "f",
      "size": 560000
    },
    {
      "age": "65+",
      "gender": "m",
      "size": 440000
    }
  ],
  "interests": {
    "Kenyér és pékáru": 0.06,
    "Reggeli és brunch": 0.07,
    "Főzés és sütés": 0.18,
    "Helyi termékek": 0.05,
    "Kávé": 0.15,
    "Egészséges étkezés": 0.12,
    "Családi programok": 0.14,
    "Futball": 0.15,
    "Számítógépes játékok": 0.12,
    "Divat": 0.16
  },
  "persona": {
    "cells": {
      "18-24|f": 0.35,
      "18-24|m": 0.25,
      "25-34|f": 0.9,
      "25-34|m": 0.6,
      "35-44|f": 0.9,
      "35-44|m": 0.6,
      "45-54|f": 0.7,
      "45-54|m": 0.5,
      "55-64|f": 0.6,
      "55-64|m": 0.4,
      "65+|f": 0.4,
      "65+|m": 0.3
    },
    "interests": {
      "Kenyér és pékáru": 1,
      "Reggeli és brunch": 0.9,
      "Helyi termékek": 0.9,
      "Főzés és sütés": 0.7,
      "Kávé": 0.6,
      "Egészséges étkezés": 0.5,
      "Családi programok": 0.5,
      "Divat": 0.15,
      "Futball": 0.05,
      "Számítógépes játékok": 0.05
    },
    "regions": {
      "Kalászd": 1,
      "Dunavár": 0.05,
      "Napkút": 0.05,
      "Tölgyesd": 0.05,
      "Révhalom": 0.05
    }
  },
  "product": {
    "price": 3490,
    "margin": 0.45,
    "landingQuality": 0.7,
    "offerStrength": 0.6
  },
  "organic": {
    "followers": {
      "fb": 1200,
      "ig": 800
    },
    "activeHours": [
      7,
      8,
      12,
      17,
      18,
      19,
      20
    ]
  }
};
