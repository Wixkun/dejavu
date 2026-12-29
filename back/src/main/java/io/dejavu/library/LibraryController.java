package io.dejavu.library;

import io.dejavu.auth.AccountService;
import io.dejavu.catalog.CatalogModels.Kind;
import io.dejavu.common.ApiErrors;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import static io.dejavu.library.LibraryModels.*;

@Validated
@RestController
@RequestMapping("/api/v1/library")
class LibraryController {
    record Tracking(Entry entry) {}
    record CollectionAdded(int added) {}
    private final AccountService accounts;
    private final LibraryRead read;
    private final LibraryWrite write;
    private final CatalogStore store;
    private final CatalogSync sync;

    LibraryController(AccountService accounts, LibraryRead read, LibraryWrite write, CatalogStore store, CatalogSync sync) {
        this.accounts = accounts;
        this.read = read;
        this.write = write;
        this.store = store;
        this.sync = sync;
    }

    @GetMapping
    List<Entry> library(Principal principal, @RequestParam(defaultValue = "en") @Pattern(regexp = "fr|en") String language) {
        return read.all(user(principal), language);
    }

    @GetMapping("/tracking/{kind:movie|tv}/{remoteId}")
    Tracking tracking(Principal principal, @PathVariable String kind, @PathVariable @Positive int remoteId) {
        return new Tracking(read.matching(user(principal), Set.of(kind.toUpperCase(Locale.ROOT) + ":" + remoteId)).stream().findFirst().orElse(null));
    }

    @GetMapping("/media/{id}")
    Entry get(Principal principal, @PathVariable @Positive long id) {
        return get(user(principal), id);
    }

    @PostMapping("/media")
    Entry add(Principal principal, @Valid @RequestBody NewEntry input) {
        var user = user(principal);
        var prepared = sync.prepare(input.reference(), input.selection());
        return get(user, write.add(user, input, prepared));
    }

    @PostMapping("/collections/{id}/films")
    CollectionAdded addCollection(Principal principal, @PathVariable @Positive int id, @Valid @RequestBody NewCollection input) {
        var user = user(principal);
        var keys = input.films().stream().map(film -> "MOVIE:" + film.tmdbId()).collect(Collectors.toSet());
        var tracked = read.matching(user, keys).stream().map(entry -> entry.media().id()).collect(Collectors.toSet());
        return new CollectionAdded(write.addCollection(user, sync.prepareCollection(id, input, tracked)));
    }

    @PatchMapping("/media/{id}")
    Entry edit(Principal principal, @PathVariable @Positive long id, @Valid @RequestBody Edit input) {
        var user = user(principal);
        CatalogSync.Prepared prepared = null;
        if (input.selection() != null) {
            var ref = store.ownedRef(user, id);
            prepared = sync.prepare(ref, input.selection());
        }
        write.editMedia(user, id, input, prepared);
        return get(user, id);
    }

    @DeleteMapping("/media/{id}")
    ResponseEntity<Void> delete(Principal principal, @PathVariable @Positive long id, @RequestParam @PositiveOrZero long version) {
        write.deleteMedia(user(principal), id, version);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/media/{id}/seasons")
    Entry attach(Principal principal, @PathVariable @Positive long id, @Valid @RequestBody Selection selection) {
        var user = user(principal);
        var ref = store.ownedRef(user, id);
        if (ref.tmdbType() != Kind.TV) throw ApiErrors.bad("invalid_category");
        write.attachExisting(user, id, selection, sync.prepare(ref, selection));
        return get(user, id);
    }

    @PostMapping("/seasons")
    Entry addSeason(Principal principal, @Valid @RequestBody NewSeasonEntry input) {
        var user = user(principal);
        var ref = input.reference();
        if (ref.tmdbType() != Kind.TV || ref.seasonNumber() == null) throw ApiErrors.bad("invalid_category");
        var selection = new Selection(List.of(ref.seasonNumber()), false, ref.seasonNumber() == 0, input.status());
        return get(user, write.createSeason(user, input, sync.prepare(ref, selection)));
    }

    @PostMapping("/media/{id}/refresh")
    Entry refresh(Principal principal, @PathVariable @Positive long id) {
        var user = user(principal);
        sync.refresh(store.ownedRef(user, id));
        return get(user, id);
    }

    @PatchMapping("/seasons/{id}")
    Entry editSeason(Principal principal, @PathVariable @Positive long id, @Valid @RequestBody Edit input) {
        if (input.selection() != null) throw ApiErrors.bad("invalid_entry");
        var user = user(principal);
        return get(user, write.editSeason(user, id, input));
    }

    @PostMapping("/seasons/{id}/progress")
    Entry step(Principal principal, @PathVariable @Positive long id, @Valid @RequestBody Step input) {
        var user = user(principal);
        return get(user, write.step(user, id, input));
    }

    @DeleteMapping("/seasons/{id}")
    Entry deleteSeason(Principal principal, @PathVariable @Positive long id, @RequestParam @PositiveOrZero long version) {
        var user = user(principal);
        return get(user, write.deleteSeason(user, id, version));
    }

    private long user(Principal principal) { return accounts.id(principal.getName()); }
    private Entry get(long user, long id) { return read.one(user, id).orElseThrow(ApiErrors::missing); }
}
