CREATE TABLE `dataset` (
	`version` text PRIMARY KEY NOT NULL,
	`publicationDate` text NOT NULL,
	`sourceUrl` text NOT NULL,
	`sourceSha256` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `units` (
	`code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`parentCode` text,
	`regionCode` text NOT NULL,
	`provinceCode` text,
	`cityCode` text,
	`municipalityCode` text,
	`groupingCode` text,
	`correspondenceCode` text,
	`oldNames` text,
	`classification` text,
	`incomeClassification` text,
	`urbanRural` text,
	`population` integer,
	`populationYear` integer,
	`status` text,
	`note` text,
	`normalizedName` text NOT NULL,
	`normalizedAliases` text NOT NULL,
	FOREIGN KEY (`parentCode`) REFERENCES `units`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`regionCode`) REFERENCES `units`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`provinceCode`) REFERENCES `units`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cityCode`) REFERENCES `units`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`municipalityCode`) REFERENCES `units`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`groupingCode`) REFERENCES `units`(`code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `units_type_name` ON `units` (`type`,`normalizedName`,`code`);--> statement-breakpoint
CREATE INDEX `units_name` ON `units` (`normalizedName`,`code`);--> statement-breakpoint
CREATE INDEX `units_parentCode` ON `units` (`parentCode`);--> statement-breakpoint
CREATE INDEX `units_regionCode` ON `units` (`regionCode`);--> statement-breakpoint
CREATE INDEX `units_provinceCode` ON `units` (`provinceCode`);--> statement-breakpoint
CREATE INDEX `units_cityCode` ON `units` (`cityCode`);--> statement-breakpoint
CREATE INDEX `units_municipalityCode` ON `units` (`municipalityCode`);--> statement-breakpoint
CREATE INDEX `units_groupingCode` ON `units` (`groupingCode`);--> statement-breakpoint
CREATE INDEX `units_correspondenceCode` ON `units` (`correspondenceCode`);