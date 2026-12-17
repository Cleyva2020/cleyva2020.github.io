---
layout: page
title: Experience
permalink: /experiences/
description: Research and industry experience.
---

{% comment %} The entries live in _data/experience.yml. Who and when sit on the left, what on the right. {% endcomment %}
{%- for job in site.data.experience -%}
  <section class="section split job">
    <div class="aside job-id">
      {%- if job.url -%}
        <a href="{{ job.url }}" aria-label="{{ job.org }} website">{% include logo.html job=job size="lg" %}</a>
      {%- else -%}
        {% include logo.html job=job size="lg" %}
      {%- endif -%}
      <h2 class="job-org">{{ job.org }}</h2>
      <p class="job-role">{{ job.role }}</p>
      {%- if job.team -%}
        <p class="job-team">{{ job.team }}</p>
      {%- endif -%}
      <p class="job-when">{{ job.start }} – {{ job.end }}</p>
    </div>

    <div class="main">
      {%- if job.body -%}
        <div class="job-text">{{ job.body | markdownify }}</div>
      {%- endif -%}

      {%- if job.notes -%}
        <ul class="notes">
          {%- for note in job.notes -%}
            <li>{{ note | markdownify | remove: '<p>' | remove: '</p>' }}</li>
          {%- endfor -%}
        </ul>
      {%- endif -%}

      {%- if job.media == 'pixel' -%}
        <div class="job-media">
          <a class="reel" href="https://www.instagram.com/reels/CvKnii0rAd5/">
            <img
              src="{{ '/assets/img/photos/pixel-reel-480.webp' | relative_url }}"
              alt="Still from a Google Instagram reel featuring Carlos"
              width="480"
              height="857"
              loading="lazy"
            >
            <span class="reel-cap">See me featured on Google's IG</span>
          </a>
          <figure class="quote">
            <blockquote>
              <p>
                Carlos is exceptionally driven, creative, and technically sharp. As an intern, he delivered a working
                spatial audio demo to our VP just two weeks in, one of more than 20 demos shown at the event, and by
                far the most popular and talked about demo.
              </p>
            </blockquote>
            <figcaption>
              Maxwell McKinnon, who managed me at Google.
              <a href="https://linkedin.com/in/carlos-leyva-capote">See what my manager had to say on LinkedIn</a>
            </figcaption>
            <details class="shot">
              <summary class="chip">Read the full recommendation</summary>
              <img
                src="{{ '/assets/img/photos/recommendation-1056.webp' | relative_url }}"
                alt="Screenshot of Maxwell McKinnon's LinkedIn recommendation for Carlos"
                width="1056"
                height="1226"
                loading="lazy"
              >
            </details>
          </figure>
        </div>
      {%- endif -%}
    </div>
  </section>
{%- endfor -%}
