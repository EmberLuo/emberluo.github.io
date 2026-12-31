[
  {% for item in site.posts %}
    {%- assign lines = item.content | newline_to_br | split: '<br />' -%}
    {%- capture outline -%}
      {%- assign table = false -%}
      {%- for line in lines -%}
        {%- if line contains '<table' -%}{%- assign table = true -%}{%- endif -%}
        {%- if table or line contains '<h2 ' or line contains '<h3 ' or line contains 'href=' or line contains '[[' or line contains '#' or line contains '<pre' or line contains '</pre>' or line contains '\[' or line contains '\]' -%}
          {{- line }}
        {%- endif -%}
        {%- if line contains '</table>' -%}{%- assign table = false -%}{%- endif -%}
      {%- endfor -%}
    {%- endcapture -%}
    {
      url: {{ item.url | relative_url | jsonify }},
      title: {{ item.title | default: item.slug | jsonify }},
      slug: {{ item.slug | jsonify }},
      file: {{ item.path | remove_first: '_posts/' | jsonify }},
      aliases: {{ item.aliases | jsonify }},
      label: {% if item.lecture %}{% assign course = site.data.courses | where: 'series', item.series | first %}{% assign num = item.number | default: item.lecture %}{{ course.short_title | default: item.series | append: ' · ' | append: num | jsonify }}{% else %}"{{ item.date | date: '%Y.%m.%d' }}"{% endif %},
      tags: {{ item.tags | jsonify }},
      outline: {{ outline | jsonify }}
    },
  {% endfor %}
]
