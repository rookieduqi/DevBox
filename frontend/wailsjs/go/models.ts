export namespace catalog {
	
	export class ToolDescriptor {
	    id: string;
	    name: string;
	    englishAlias: string;
	    category: string;
	    categoryName: string;
	    icon: string;
	    keywords: string[];
	    route: string;
	    since: string;
	    enabled: boolean;
	    implemented: boolean;
	    supportsM1: boolean;
	    description: string;
	
	    static createFrom(source: any = {}) {
	        return new ToolDescriptor(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.englishAlias = source["englishAlias"];
	        this.category = source["category"];
	        this.categoryName = source["categoryName"];
	        this.icon = source["icon"];
	        this.keywords = source["keywords"];
	        this.route = source["route"];
	        this.since = source["since"];
	        this.enabled = source["enabled"];
	        this.implemented = source["implemented"];
	        this.supportsM1 = source["supportsM1"];
	        this.description = source["description"];
	    }
	}

}

export namespace clock {
	
	export class Candidate {
	    disambiguation: string;
	    timestamp: string;
	    offsetSeconds: number;
	    offsetLabel: string;
	
	    static createFrom(source: any = {}) {
	        return new Candidate(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.disambiguation = source["disambiguation"];
	        this.timestamp = source["timestamp"];
	        this.offsetSeconds = source["offsetSeconds"];
	        this.offsetLabel = source["offsetLabel"];
	    }
	}
	export class Zone {
	    kind: string;
	    offsetMinutes?: number;
	
	    static createFrom(source: any = {}) {
	        return new Zone(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.offsetMinutes = source["offsetMinutes"];
	    }
	}
	export class Payload {
	    direction: string;
	    unit: string;
	    zone: Zone;
	    timestamp?: string;
	    dateTime?: string;
	    disambiguation?: string;
	
	    static createFrom(source: any = {}) {
	        return new Payload(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.direction = source["direction"];
	        this.unit = source["unit"];
	        this.zone = this.convertValues(source["zone"], Zone);
	        this.timestamp = source["timestamp"];
	        this.dateTime = source["dateTime"];
	        this.disambiguation = source["disambiguation"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Problem {
	    code: string;
	    message: string;
	    retryable: boolean;
	    candidates?: Candidate[];
	
	    static createFrom(source: any = {}) {
	        return new Problem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.message = source["message"];
	        this.retryable = source["retryable"];
	        this.candidates = this.convertValues(source["candidates"], Candidate);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Request {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    payload: Payload;
	
	    static createFrom(source: any = {}) {
	        return new Request(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.payload = this.convertValues(source["payload"], Payload);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ZoneInfo {
	    kind: string;
	    name: string;
	    offsetSeconds: number;
	    offsetLabel: string;
	
	    static createFrom(source: any = {}) {
	        return new ZoneInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.kind = source["kind"];
	        this.name = source["name"];
	        this.offsetSeconds = source["offsetSeconds"];
	        this.offsetLabel = source["offsetLabel"];
	    }
	}
	export class Result {
	    direction: string;
	    unit: string;
	    timestamp: string;
	    dateTime: string;
	    zone: ZoneInfo;
	    precisionLost: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Result(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.direction = source["direction"];
	        this.unit = source["unit"];
	        this.timestamp = source["timestamp"];
	        this.dateTime = source["dateTime"];
	        this.zone = this.convertValues(source["zone"], ZoneInfo);
	        this.precisionLost = source["precisionLost"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Response {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    status: string;
	    value?: Result;
	    error?: Problem;
	
	    static createFrom(source: any = {}) {
	        return new Response(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.status = source["status"];
	        this.value = this.convertValues(source["value"], Result);
	        this.error = this.convertValues(source["error"], Problem);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	

}

export namespace hash {
	
	export class Problem {
	    code: string;
	    message: string;
	    retryable: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Problem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.message = source["message"];
	        this.retryable = source["retryable"];
	    }
	}
	export class Request {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    operation: string;
	    text?: string;
	
	    static createFrom(source: any = {}) {
	        return new Request(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.operation = source["operation"];
	        this.text = source["text"];
	    }
	}
	export class Result {
	    operation: string;
	    algorithm?: string;
	    digest?: string;
	    uuid?: string;
	
	    static createFrom(source: any = {}) {
	        return new Result(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.operation = source["operation"];
	        this.algorithm = source["algorithm"];
	        this.digest = source["digest"];
	        this.uuid = source["uuid"];
	    }
	}
	export class Response {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    status: string;
	    value?: Result;
	    error?: Problem;
	
	    static createFrom(source: any = {}) {
	        return new Response(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.status = source["status"];
	        this.value = this.convertValues(source["value"], Result);
	        this.error = this.convertValues(source["error"], Problem);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace jsonfmt {
	
	export class Payload {
	    operation: string;
	    text: string;
	    indent: number;
	
	    static createFrom(source: any = {}) {
	        return new Payload(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.operation = source["operation"];
	        this.text = source["text"];
	        this.indent = source["indent"];
	    }
	}
	export class Size {
	    actualBytes: number;
	    limitBytes: number;
	
	    static createFrom(source: any = {}) {
	        return new Size(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.actualBytes = source["actualBytes"];
	        this.limitBytes = source["limitBytes"];
	    }
	}
	export class Problem {
	    code: string;
	    message: string;
	    retryable: boolean;
	    offsetBytes?: number;
	    line?: number;
	    columnBytes?: number;
	    details?: Size;
	
	    static createFrom(source: any = {}) {
	        return new Problem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.message = source["message"];
	        this.retryable = source["retryable"];
	        this.offsetBytes = source["offsetBytes"];
	        this.line = source["line"];
	        this.columnBytes = source["columnBytes"];
	        this.details = this.convertValues(source["details"], Size);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace jsonjob {
	
	export class Lookup {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    operationId: string;
	
	    static createFrom(source: any = {}) {
	        return new Lookup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.operationId = source["operationId"];
	    }
	}
	export class Receipt {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    operationId: string;
	    status: string;
	    error?: jsonfmt.Problem;
	
	    static createFrom(source: any = {}) {
	        return new Receipt(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.operationId = source["operationId"];
	        this.status = source["status"];
	        this.error = this.convertValues(source["error"], jsonfmt.Problem);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Request {
	    requestId: string;
	    generation: number;
	    toolId: string;
	    payload: jsonfmt.Payload;
	
	    static createFrom(source: any = {}) {
	        return new Request(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.requestId = source["requestId"];
	        this.generation = source["generation"];
	        this.toolId = source["toolId"];
	        this.payload = this.convertValues(source["payload"], jsonfmt.Payload);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace settings {
	
	export class Failure {
	    code: string;
	    message: string;
	    retryable: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Failure(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.code = source["code"];
	        this.message = source["message"];
	        this.retryable = source["retryable"];
	    }
	}
	export class Preferences {
	    theme: string;
	    sidebarCollapsed: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Preferences(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.theme = source["theme"];
	        this.sidebarCollapsed = source["sidebarCollapsed"];
	    }
	}
	export class Response {
	    status: string;
	    value?: Preferences;
	    error?: Failure;
	    recovery: string;
	
	    static createFrom(source: any = {}) {
	        return new Response(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.status = source["status"];
	        this.value = this.convertValues(source["value"], Preferences);
	        this.error = this.convertValues(source["error"], Failure);
	        this.recovery = source["recovery"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

