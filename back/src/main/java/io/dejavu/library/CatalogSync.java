package io.dejavu.library;

import io.dejavu.catalog.CatalogModels.*;
import io.dejavu.catalog.CatalogService;
import io.dejavu.common.ApiErrors;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static io.dejavu.library.LibraryModels.*;

@Service
class CatalogSync {
    record Prepared(Details details, Map<Integer, Season> metadata, List<Integer> selection) {}
    record PreparedFilm(NewEntry input, Details details) {}

    private final CatalogService catalog;
    private final CatalogStore store;

    CatalogSync(CatalogService catalog, CatalogStore store) {
        this.catalog = catalog;
        this.store = store;
    }

    Prepared prepare(Ref ref, Selection selection) {
        var details = catalog.details(ref.tmdbType(), ref.tmdbId(), "en");
        if (selection == null) return new Prepared(details, Map.of(), List.of());
        if (ref.tmdbType() == Kind.MOVIE) throw ApiErrors.bad("invalid_category");
        if (selection.all() && selection.numbers() != null && !selection.numbers().isEmpty()) throw ApiErrors.bad("invalid_selection");
        var today = LocalDate.now();
        List<Integer> numbers = selection.all()
                ? details.seasons().stream().filter(item -> (item.number() > 0 || selection.includeSpecials())
                        && TrackingRules.available(item.airDate(), null, today)).map(SeasonSummary::number).toList()
                : selection.numbers() == null ? List.of() : selection.numbers().stream().distinct().toList();
        if (numbers.isEmpty() || numbers.size() > 100 || !details.seasons().stream().map(SeasonSummary::number).toList().containsAll(numbers)) {
            throw ApiErrors.bad("invalid_selection");
        }
        var metadata = new HashMap<Integer, Season>();
        // Metadata for past seasons is sufficient for a bulk planned add; confirm episode-level data for active/explicit selections.
        var last = details.lastBroadcast();
        var active = last == null ? -1 : last.season();
        for (var number : numbers) {
            if (numbers.size() <= 5 || number == active || selection.status() == Status.COMPLETED) {
                metadata.put(number, catalog.season(ref.tmdbId(), number, "en"));
            }
        }
        return new Prepared(details, metadata, numbers);
    }

    List<PreparedFilm> prepareCollection(int id, NewCollection input, Set<Integer> tracked) {
        var today = LocalDate.now();
        var selected = new HashSet<Integer>();
        for (var film : input.films()) {
            if (!selected.add(film.tmdbId())) throw ApiErrors.bad("invalid_collection_selection");
            TrackingRules.validate(film.rating(), null, null, today);
        }
        var collection = catalog.collection(id, "en").results().stream().map(Media::id).collect(Collectors.toSet());
        if (!collection.containsAll(selected)) throw ApiErrors.bad("invalid_collection_selection");
        return input.films().stream().filter(film -> !tracked.contains(film.tmdbId()))
                .sorted(Comparator.comparingInt(CollectionFilm::tmdbId)).map(film -> {
                    var ref = new Ref(Kind.MOVIE, film.tmdbId(), null);
                    var entry = new NewEntry(ref, input.status(), film.rating(), null, null, null, null);
                    return new PreparedFilm(entry, catalog.details(Kind.MOVIE, film.tmdbId(), "en"));
                }).toList();
    }

    long refresh(Ref ref) {
        var details = catalog.details(ref.tmdbType(), ref.tmdbId(), "en");
        var metadata = new HashMap<Integer, Season>();
        var tracked = new HashSet<>(store.tracked(ref));
        for (var season : details.seasons()) {
            if (tracked.contains(season.number())) {
                try {
                    metadata.put(season.number(), catalog.season(ref.tmdbId(), season.number(), "en"));
                } catch (ResponseStatusException failure) {
                    if (failure.getStatusCode().value() != 404) throw failure;
                }
            }
        }
        return store.save(details, metadata);
    }

    @Scheduled(initialDelayString = "PT10M", fixedDelayString = "PT15M")
    void refreshStale() {
        for (var ref : store.stale()) {
            try {
                refresh(ref);
            } catch (ResponseStatusException ignored) {
                // Stored metadata remains available; retry after the next scheduling interval.
                break;
            }
        }
    }
}
