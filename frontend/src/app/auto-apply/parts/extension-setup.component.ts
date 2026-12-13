import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

/** Install steps for the Chrome Co-Pilot extension. */
@Component({
  selector: 'app-extension-setup',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './extension-setup.component.html',
  styleUrl: './extension-setup.component.scss',
})
export class ExtensionSetupComponent {
  readonly token = input('');
  readonly download = output<void>();
  readonly sync = output<void>();
  readonly copyToken = output<void>();
}
