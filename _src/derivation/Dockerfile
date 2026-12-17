# The environment the SMT parser needs: SWI-Prolog 10.0.2 (the version its core.qlf was compiled with) and,
# for the WordNet stemming it calls through the Python bridge, NLTK with the WordNet corpus.
FROM swipl:10.0.2
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3-nltk \
 && rm -rf /var/lib/apt/lists/*
RUN python3 -m nltk.downloader -d /usr/share/nltk_data wordnet
