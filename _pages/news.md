---
layout: page
title: News
permalink: /news/
description: News and announcements.
---

{% comment %} One section per year, newest first. The entries live in _news/. {% endcomment %}
{%- assign sorted = site.news | sort: 'date' | reverse -%}
{%- assign years = sorted | group_by_exp: 'item', "item.date | date: '%Y'" -%}
{%- for year in years -%}
  <section class="section split" aria-labelledby="h-{{ year.name }}">
    <div class="aside">
      <h2 class="h" id="h-{{ year.name }}">{{ year.name }}</h2>
    </div>
    <div class="main">
      {% include news-list.html items=year.items %}
    </div>
  </section>
{%- endfor -%}
