-- Published site content is data, rendered by the static GitHub Pages frontend.
update storage.buckets
set allowed_mime_types = array['application/json','application/xml','text/plain']::text[],
    file_size_limit = 1048576,
    public = true
where id = 'socialos-published-sites';
