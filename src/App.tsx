import { useState } from "react";
import { Separator } from "./@/components/ui/separator";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./@/components/ui/card";
import { Badge } from "./@/components/ui/badge";
import { Button } from "./@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./@/components/ui/select";
import { Input } from "./@/components/ui/input";
import { ScrollArea } from "./@/components/ui/scroll-area";

const descriptions = {
  "write-through": "Writes update the cache and database together.",
  "write-back": "Writes update the cache first. Flush dirty values to the database later.",
  "write-around": "Writes go to the database and bypass the cache.",
  "cache-aside": "Writes update the database and invalidate the cache.",
};

type Pattern = keyof typeof descriptions;
type Store = Record<string, string>;

function isPattern(value: string): value is Pattern {
  return Object.hasOwn(descriptions, value);
}

type StoreCardProps = {
  title: string;
  description: string;
  store: Store;
  dirty?: Store;
};

function StoreCard({ title, description, store, dirty }: StoreCardProps) {
  const entries = Object.entries(store);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>{title}</CardTitle>
          <Badge variant="secondary">{description}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Empty</p>
        ) : (
          <div className="space-y-3">
            {entries.map(([key, value]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <code className="break-all text-primary">{key}</code>
                <span className="break-all text-right">{value}</span>
                {dirty?.[key] && <Badge variant="outline">Dirty</Badge>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function App() {
  const [pattern, setPattern] = useState<Pattern>("write-through");
  const [cache, setCache] = useState<Store>({});
  const [database, setDatabase] = useState<Store>({});
  const [dirty, setDirty] = useState<Store>({});
  const [key, setKey] = useState("user:1");
  const [value, setValue] = useState("Ishan Joshi");
  const [messages, setMessages] = useState<string[]>([]);

  function log(message: string) {
    setMessages((current) => [message, ...current].slice(0, 8));
  }

  function write() {
    const cleanKey = key.trim();

    if (!cleanKey) {
      log("Enter a key before writing.");
      return;
    }

    switch (pattern) {
      case "write-through":
        setCache((current) => ({ ...current, [cleanKey]: value }));
        setDatabase((current) => ({ ...current, [cleanKey]: value }));
        setDirty((current) => {
          const next = { ...current };
          delete next[cleanKey];
          return next;
        });
        log(`Write-through: wrote "${cleanKey}" to cache and database.`);
        break;

      case "write-back":
        setCache((current) => ({ ...current, [cleanKey]: value }));
        setDirty((current) => ({ ...current, [cleanKey]: "true" }));
        log(`Write-back: updated "${cleanKey}" in cache. Database unchanged.`);
        break;

      case "write-around":
      case "cache-aside":
        setDatabase((current) => ({ ...current, [cleanKey]: value }));
        setCache((current) => {
          const next = { ...current };
          delete next[cleanKey];
          return next;
        });
        log(`${pattern}: wrote "${cleanKey}" to database and invalidated the cache.`);
        break;
    }
  }

  function read() {
    const cleanKey = key.trim();

    if (!cleanKey) {
      log("Enter a key before reading.");
      return;
    }

    if (Object.hasOwn(cache, cleanKey)) {
      log(`Cache hit: "${cleanKey}" = "${cache[cleanKey]}".`);
      return;
    }

    if (!Object.hasOwn(database, cleanKey)) {
      log(`Cache miss: "${cleanKey}" was not found in the database.`);
      return;
    }

    const foundValue = database[cleanKey];

    if (foundValue === undefined) {
      log(`Could not read "${cleanKey}" from the database.`);
      return;
    }

    setCache((current) => ({ ...current, [cleanKey]: foundValue }));
    log(`Cache miss: loaded "${cleanKey}" from the database into cache.`);
  }

  function flush() {
    const dirtyKeys = Object.keys(dirty).filter(
      (dirtyKey) => dirty[dirtyKey] && Object.hasOwn(cache, dirtyKey),
    );

    if (dirtyKeys.length === 0) {
      log("Nothing to flush.");
      return;
    }

    setDatabase((current) => {
      const next = { ...current };

      for (const dirtyKey of dirtyKeys) {
        const dirtyValue = cache[dirtyKey];
        if (dirtyValue !== undefined) next[dirtyKey] = dirtyValue;
      }

      return next;
    });

    setDirty((current) => {
      const next = { ...current };
      for (const dirtyKey of dirtyKeys) delete next[dirtyKey];
      return next;
    });

    log(`Flushed ${dirtyKeys.length} value(s) to the database.`);
  }

  function reset() {
    setCache({});
    setDatabase({});
    setDirty({});
    setMessages([]);
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl space-y-8 p-4 md:p-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-widest text-primary">
              REDIS IN ACTION
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
              Cache patterns, made visible
            </h1>
            <p className="mt-2 text-muted-foreground">
              Try a read or write and watch the cache and database change.
            </p>
            <p className="text-muted-foreground">Visualize Redis-inspired cache patterns and database interactions in your browser.</p>
          </div>
          <Button variant="outline" onClick={reset}>
            Reset
          </Button>
        </header>

        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Simulator controls</CardTitle>
              <CardDescription>{descriptions[pattern]}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium">Cache pattern</label>
                <Select
                  value={pattern}
                  onValueChange={(selected) => {
                    if (isPattern(selected)) setPattern(selected);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a pattern" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="write-through">Write-through</SelectItem>
                    <SelectItem value="write-back">Write-back</SelectItem>
                    <SelectItem value="write-around">Write-around</SelectItem>
                    <SelectItem value="cache-aside">Cache-aside</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label htmlFor="key" className="text-sm font-medium">Key</label>
                <Input
                  id="key"
                  value={key}
                  onChange={(event) => setKey(event.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="value" className="text-sm font-medium">Value</label>
                <Input
                  id="value"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={read}>Read key</Button>
                <Button onClick={write}>Write value</Button>
              </div>

              {pattern === "write-back" && (
                <Button className="w-full" variant="secondary" onClick={flush}>
                  Flush to database
                </Button>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <section className="grid gap-4 md:grid-cols-2">
              <StoreCard
                title="Cache"
                description="Fast"
                store={cache}
                dirty={dirty}
              />
              <StoreCard
                title="Database"
                description="Persistent"
                store={database}
              />
            </section>

            <Card>
              <CardHeader>
                <CardTitle>Activity</CardTitle>
                <CardDescription>Recent simulator actions</CardDescription>
              </CardHeader>
              <CardContent>
                {messages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Choose an action to get started.
                  </p>
                ) : (
                  <ScrollArea className="h-48">
                    <div className="space-y-3 pr-4">
                      {messages.map((message, index) => (
                        <div key={`${message}-${index}`}>
                          <p className="text-sm">{message}</p>
                          {index < messages.length - 1 && (
                            <Separator className="mt-3" />
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}